'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { FormEvent } from 'react'
import marketsJson from '../../data/markets.json'
import { registrarEvento } from '../../eventos'
import { supabaseAtivo } from '../../colaboracao/supabase'
import { gerarUuid, obterIdAnonimo } from '../../gondola/armazenamento'
import {
  assinarHashBackup,
  codificarBackupLista,
  decodificarBackupLista,
  limparHashBackupDaUrl,
  obterHashBackupCliente,
  obterHashBackupServidor,
} from '../../gondola/backup'
import type { BackupListaDecodificado } from '../../gondola/backup'
import {
  assinarEstadoGondola,
  atualizarHistoricoNoStore,
  atualizarListaNoStore,
  criarListaNoStore,
  excluirListaNoStore,
  importarListaBackupNoStore,
  obterEstadoCliente,
  obterEstadoServidor,
  recarregarEstadoDoStorage,
  selecionarListaNoStore,
} from '../../gondola/store'
import {
  calcularConferenciaCaixa,
  formatarCampoPreco,
  limparQuantidade,
  parsearPrecoBr,
  prepararReusoLista,
  resumoListaAtiva,
  subtotalGondolaItem,
} from '../../gondola/calculos'
import {
  agruparItensPorSetor,
  ATALHOS_NOVAS_LISTAS,
  formatarListaParaCompartilhar,
  formatarQuantidadeUnidade,
  montarUrlWhatsappLista,
  nomeDoSetor,
  rotuloPorUnidade,
  SETORES_MERCADO,
  sugerirSetor,
  sugerirUnidade,
  UNIDADES_ITEM,
} from '../../gondola/setores'
import { salvarEEnfileirarCompra, sincronizarFilaPendente } from '../../gondola/sincronizacao'
import { LIMITES_COMPRA } from '../../gondola/tipos'
import type {
  CompraFechada,
  ItemConferenciaEntrada,
  ItemListaGenerica,
  SetorMercadoId,
  UnidadeItem,
} from '../../gondola/tipos'
import { brl } from '../../utils'
import ItemListaCard from './ItemListaCard'

interface MercadoOpcao {
  id: string
  name: string
  shortName: string
  slug: string
}

interface Props {
  onAbrirComparador?: () => void
}

const MERCADOS_CASCAVEL = marketsJson as MercadoOpcao[]
const OUTRO_MERCADO_ID = '__outro__'

interface EstadoDivergenciaItem {
  divergente: boolean
  textoPrecoCaixa: string
}

function formatarDataHora(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, 10)
  }
}

function formatarDiferenca(valor: number): string {
  if (valor === 0) return 'R$ 0,00'
  const sinal = valor > 0 ? '+' : '−'
  return `${sinal}${brl(Math.abs(valor))}`
}

function rotuloSync(status: CompraFechada['statusSync']): { texto: string; classe: string } {
  if (status === 'sincronizada') {
    return { texto: 'Preços enviados', classe: 'bg-marca-100 text-marca-900 border-marca-200' }
  }
  if (status === 'pendente') {
    return { texto: 'Aguardando sinal', classe: 'bg-amber-50 text-amber-900 border-amber-200' }
  }
  return { texto: 'Salva no aparelho', classe: 'bg-slate-100 text-slate-700 border-slate-200' }
}

export default function ListaGenerica({ onAbrirComparador }: Props) {
  const { listas, listaAtivaId, itens, historico, qtdPendentes } = useSyncExternalStore(
    assinarEstadoGondola,
    obterEstadoCliente,
    obterEstadoServidor,
  )

  const listaAtiva = useMemo(
    () => listas.find((l) => l.id === listaAtivaId) ?? listas[0],
    [listas, listaAtivaId],
  )
  const nomeListaAtiva = listaAtiva?.nome ?? 'Supermercado'

  // Navegação interna: lista ativa, conferência no caixa ou histórico local
  const [visao, setVisao] = useState<'lista' | 'caixa' | 'historico'>('lista')
  const [avisoSalvo, setAvisoSalvo] = useState<string | null>(null)
  const [sincronizando, setSincronizando] = useState(false)

  // Backup da lista ativa no fragmento da URL + prévia de importação
  const hashAtual = useSyncExternalStore(
    assinarHashBackup,
    obterHashBackupCliente,
    obterHashBackupServidor,
  )
  const resultadoImportacao = useMemo(() => decodificarBackupLista(hashAtual), [hashAtual])
  const ultimoHashPreviaRegistrado = useRef<string | null>(null)
  const [backupGerado, setBackupGerado] = useState<{
    listaId: string
    nomeLista: string
    url: string
    totalItens: number
    qtdPendentes: number
    feedbackCopia: string | null
  } | null>(null)
  const [erroImportacaoLimite, setErroImportacaoLimite] = useState<string | null>(null)

  useEffect(() => {
    if (resultadoImportacao.tipo === 'valido' && hashAtual && ultimoHashPreviaRegistrado.current !== hashAtual) {
      ultimoHashPreviaRegistrado.current = hashAtual
      registrarEvento('backup_lista_previa_aberta')
    }
  }, [resultadoImportacao, hashAtual])

  // Múltiplas listas (criação rápida)
  const [criandoLista, setCriandoLista] = useState(false)
  const [nomeNovaLista, setNomeNovaLista] = useState('')

  // Filtros e organização no corredor (adaptados do app Suas Compras)
  const [apenasPendentes, setApenasPendentes] = useState(false)
  const [agruparPorSetor, setAgruparPorSetor] = useState(true)

  // Formulário rápido de adicionar item
  const campoNomeRef = useRef<HTMLInputElement>(null)
  const [novoNome, setNovoNome] = useState('')
  const [novaQtd, setNovaQtd] = useState('1')
  const [novaUnidade, setNovaUnidade] = useState<UnidadeItem>('un')
  const [unidadeAlteradaManual, setUnidadeAlteradaManual] = useState(false)
  const [novoSetor, setNovoSetor] = useState<'auto' | SetorMercadoId>('auto')
  const [novoPreco, setNovoPreco] = useState('')
  const [rascunhoPrecos, setRascunhoPrecos] = useState<Record<string, string>>({})

  // Estado da etapa "Conferir no caixa (Gôndola × Caixa)"
  const [mercadoSelecionado, setMercadoSelecionado] = useState<string>('')
  const [outroMercadoNome, setOutroMercadoNome] = useState('')
  const [divergencias, setDivergencias] = useState<Record<string, EstadoDivergenciaItem>>({})
  const [textoTotalCaixa, setTextoTotalCaixa] = useState('')
  const [erroFechamento, setErroFechamento] = useState<string | null>(null)
  const [salvandoCompra, setSalvandoCompra] = useState(false)

  // Tenta sincronizar a fila pendente na abertura e sempre que a internet voltar
  useEffect(() => {
    const tentarSync = () => {
      void sincronizarFilaPendente().then(() => {
        recarregarEstadoDoStorage()
      })
    }
    tentarSync()
    window.addEventListener('online', tentarSync)
    return () => window.removeEventListener('online', tentarSync)
  }, [])

  const resumo = useMemo(() => resumoListaAtiva(itens), [itens])

  const setorAutoPrevisto = useMemo(
    () => sugerirSetor(novoNome, nomeListaAtiva),
    [novoNome, nomeListaAtiva],
  )

  const itensVisiveis = useMemo(
    () => (apenasPendentes ? itens.filter((i) => !i.pego) : itens),
    [itens, apenasPendentes],
  )

  const gruposPorSetor = useMemo(() => agruparItensPorSetor(itensVisiveis), [itensVisiveis])

  const textoCompartilhar = useMemo(
    () => formatarListaParaCompartilhar(nomeListaAtiva, itens, apenasPendentes),
    [nomeListaAtiva, itens, apenasPendentes],
  )
  const urlWhatsapp = useMemo(() => montarUrlWhatsappLista(textoCompartilhar), [textoCompartilhar])

  // Itens que entram na conferência do caixa: os pegos, ou todos se a pessoa não marcou nenhum check
  const itensParaCaixa = useMemo(() => {
    const pegos = itens.filter((i) => i.pego)
    return pegos.length > 0 ? pegos : itens
  }, [itens])
  const usandoTodosSemCheck = itens.length > 0 && resumo.qtdPegos === 0

  const entradasConferencia: ItemConferenciaEntrada[] = useMemo(
    () =>
      itensParaCaixa.map((item) => {
        const div = divergencias[item.id]
        const precoCaixa = div?.divergente ? parsearPrecoBr(div.textoPrecoCaixa) : null
        return {
          id: item.id,
          nome: item.nome,
          quantidade: item.quantidade,
          unidade: item.unidade,
          setor: item.setor,
          modoPreco: item.modoPreco,
          precoGondola: item.precoGondola,
          divergenteNoCaixa: Boolean(div?.divergente),
          precoCaixa,
        }
      }),
    [itensParaCaixa, divergencias],
  )

  const totalCaixaInformado = useMemo(() => parsearPrecoBr(textoTotalCaixa), [textoTotalCaixa])
  const conferencia = useMemo(
    () => calcularConferenciaCaixa(entradasConferencia, totalCaixaInformado),
    [entradasConferencia, totalCaixaInformado],
  )

  function alterarNovoNome(valor: string) {
    setNovoNome(valor)
    if (!unidadeAlteradaManual) {
      setNovaUnidade(sugerirUnidade(valor) ?? 'un')
    }
  }

  function adicionarItem(e: FormEvent) {
    e.preventDefault()
    const nomeLimpo = novoNome.trim().slice(0, LIMITES_COMPRA.maxNomeItem)
    if (!nomeLimpo) {
      campoNomeRef.current?.focus()
      return
    }
    const qtd = limparQuantidade(Number(novaQtd.replace(',', '.')))
    const preco = parsearPrecoBr(novoPreco)
    const setorFinal: SetorMercadoId =
      novoSetor === 'auto' ? sugerirSetor(nomeLimpo, nomeListaAtiva) : novoSetor
    const id = gerarUuid()
    const novo: ItemListaGenerica = {
      id,
      nome: nomeLimpo,
      quantidade: qtd,
      unidade: novaUnidade,
      setor: setorFinal,
      pego: false,
      precoGondola: preco,
      modoPreco: 'unitario',
    }
    atualizarListaNoStore((atual) => [...atual, novo])
    setRascunhoPrecos((atual) => ({ ...atual, [id]: formatarCampoPreco(preco) }))
    setNovoNome('')
    setNovaQtd('1')
    setNovaUnidade('un')
    setUnidadeAlteradaManual(false)
    setNovoSetor('auto')
    setNovoPreco('')
    setAvisoSalvo(null)
    campoNomeRef.current?.focus()
  }

  function criarNovaLista(nome: string) {
    const criada = criarListaNoStore(nome)
    if (!criada) return
    setNomeNovaLista('')
    setCriandoLista(false)
    setApenasPendentes(false)
    setAvisoSalvo(`Lista "${criada.nome}" criada e selecionada.`)
    campoNomeRef.current?.focus()
  }

  function handleCriarListaSubmit(e: FormEvent) {
    e.preventDefault()
    criarNovaLista(nomeNovaLista)
  }

  function alternarPego(id: string) {
    atualizarListaNoStore((atual) => atual.map((i) => (i.id === id ? { ...i, pego: !i.pego } : i)))
  }

  function alterarQuantidade(id: string, delta: number) {
    atualizarListaNoStore((atual) =>
      atual.map((i) => {
        if (i.id !== id) return i
        const passo = !Number.isInteger(i.quantidade) ? 0.5 * Math.sign(delta) : delta
        const minimo = !Number.isInteger(i.quantidade) ? 0.5 : 1
        const proxima = limparQuantidade(Math.max(minimo, i.quantidade + passo))
        return { ...i, quantidade: proxima }
      }),
    )
  }

  function alterarPrecoGondola(id: string, texto: string) {
    setRascunhoPrecos((atual) => ({ ...atual, [id]: texto }))
    const valor = parsearPrecoBr(texto)
    atualizarListaNoStore((atual) => atual.map((i) => (i.id === id ? { ...i, precoGondola: valor } : i)))
  }

  function alternarModoPreco(id: string) {
    atualizarListaNoStore((atual) =>
      atual.map((i) =>
        i.id === id ? { ...i, modoPreco: i.modoPreco === 'unitario' ? 'total' : 'unitario' } : i,
      ),
    )
  }

  function salvarEdicaoItem(
    id: string,
    dados: { nome: string; quantidade: number; unidade: UnidadeItem; setor: SetorMercadoId },
  ) {
    atualizarListaNoStore((atual) =>
      atual.map((i) =>
        i.id === id
          ? {
              ...i,
              nome: dados.nome,
              quantidade: limparQuantidade(dados.quantidade),
              unidade: dados.unidade,
              setor: dados.setor,
            }
          : i,
      ),
    )
  }

  function removerItem(id: string) {
    atualizarListaNoStore((atual) => atual.filter((i) => i.id !== id))
    setRascunhoPrecos((atual) => {
      const copia = { ...atual }
      delete copia[id]
      return copia
    })
  }

  async function copiarListaOrganizada() {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(textoCompartilhar)
        setAvisoSalvo(`Lista "${nomeListaAtiva}" copiada (organizada por categoria).`)
        return
      }
    } catch {
      // Fallback abaixo caso o navegador bloqueie clipboard sem foco
    }
    setAvisoSalvo('Use o botão WhatsApp ao lado para enviar sua lista organizada por categoria.')
  }

  function gerarBackupListaAtiva() {
    if (!listaAtiva || listaAtiva.itens.length === 0) return
    const origem = typeof window !== 'undefined' ? window.location.origin : 'https://www.mercavel.com.br'
    const gerado = codificarBackupLista(listaAtiva, origem)
    setBackupGerado({
      listaId: listaAtiva.id,
      nomeLista: listaAtiva.nome,
      url: gerado.url,
      totalItens: gerado.totalItens,
      qtdPendentes: gerado.qtdPendentes,
      feedbackCopia: null,
    })
    registrarEvento('backup_lista_gerado')
  }

  async function copiarLinkBackup(url: string) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
        setBackupGerado((atual) =>
          atual ? { ...atual, feedbackCopia: 'Link de backup copiado! Guarde em um lugar seguro.' } : null,
        )
        return
      }
    } catch {
      // Fallback manual no campo abaixo
    }
    setBackupGerado((atual) =>
      atual ? { ...atual, feedbackCopia: 'Selecione e copie o link no campo abaixo.' } : null,
    )
  }

  async function compartilharLinkBackup(url: string) {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Backup da lista no Mercavel',
          text: 'Link de backup da minha lista de compras no Mercavel:',
          url,
        })
        setBackupGerado((atual) =>
          atual ? { ...atual, feedbackCopia: 'Link compartilhado.' } : null,
        )
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return
      }
    }
    await copiarLinkBackup(url)
  }

  function confirmarImportacaoBackup(backup: BackupListaDecodificado) {
    setErroImportacaoLimite(null)
    const criada = importarListaBackupNoStore(backup.nome, backup.itens)
    if (!criada) {
      setErroImportacaoLimite(
        `Você já atingiu o limite de ${LIMITES_COMPRA.maxListas} listas salvas. Exclua uma lista antiga antes de importar.`,
      )
      return
    }
    limparHashBackupDaUrl()
    registrarEvento('backup_lista_importada')
    setVisao('lista')
    setApenasPendentes(false)
    setAvisoSalvo(
      `Lista "${criada.nome}" importada como nova lista (${criada.itens.length} ${criada.itens.length === 1 ? 'item' : 'itens'}). Suas outras listas foram mantidas.`,
    )
  }

  function cancelarImportacaoBackup() {
    setErroImportacaoLimite(null)
    limparHashBackupDaUrl()
  }

  function abrirConferenciaCaixa() {
    setErroFechamento(null)
    setAvisoSalvo(null)
    setVisao('caixa')
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function alternarDivergenciaItem(item: ItemListaGenerica) {
    setDivergencias((atual) => {
      const existente = atual[item.id]
      if (existente?.divergente) {
        return { ...atual, [item.id]: { divergente: false, textoPrecoCaixa: '' } }
      }
      return {
        ...atual,
        [item.id]: {
          divergente: true,
          textoPrecoCaixa: existente?.textoPrecoCaixa || formatarCampoPreco(item.precoGondola),
        },
      }
    })
  }

  function alterarPrecoCaixaItem(id: string, texto: string) {
    setDivergencias((atual) => ({
      ...atual,
      [id]: { divergente: true, textoPrecoCaixa: texto },
    }))
  }

  async function fecharESalvarCompra(e: FormEvent) {
    e.preventDefault()
    setErroFechamento(null)

    if (itensParaCaixa.length === 0) {
      setErroFechamento('Adicione pelo menos um item antes de fechar a compra.')
      return
    }

    let mercadoSlug: string | null = null
    let mercadoNome = ''
    if (mercadoSelecionado === OUTRO_MERCADO_ID) {
      mercadoNome = outroMercadoNome.trim().slice(0, LIMITES_COMPRA.maxMercadoNome)
      if (!mercadoNome) {
        setErroFechamento('Digite o nome do mercado em "Outro mercado".')
        return
      }
    } else if (mercadoSelecionado) {
      const m = MERCADOS_CASCAVEL.find((x) => x.slug === mercadoSelecionado)
      if (!m) {
        setErroFechamento('Escolha um mercado para salvar a compra.')
        return
      }
      mercadoSlug = m.slug
      mercadoNome = m.name
    } else {
      setErroFechamento('Escolha em qual mercado você fez a compra.')
      return
    }

    setSalvandoCompra(true)
    try {
      const compra: CompraFechada = {
        clientUuid: gerarUuid(),
        idAnonimo: obterIdAnonimo(),
        mercadoSlug,
        mercadoNome,
        itens: conferencia.itens,
        totalGondola: conferencia.totalGondola,
        totalCaixaInformado,
        totalCaixa: conferencia.totalCaixa,
        divergenciaItens: conferencia.divergenciaItens,
        divergenciaTotal: conferencia.divergenciaTotal,
        qtdItens: conferencia.qtdItens,
        qtdDivergentes: conferencia.qtdDivergentes,
        fechadaEm: new Date().toISOString(),
        statusSync: supabaseAtivo() ? 'pendente' : 'local',
      }

      const resultado = await salvarEEnfileirarCompra(compra)

      // Limpa a lista ativa (ou mantém só o que não foi pego, se a pessoa deixou itens sem pegar)
      const restantes = usandoTodosSemCheck ? [] : itens.filter((i) => !i.pego)
      atualizarListaNoStore(() => restantes)
      recarregarEstadoDoStorage()
      setRascunhoPrecos(
        Object.fromEntries(restantes.map((i) => [i.id, formatarCampoPreco(i.precoGondola)])),
      )
      setDivergencias({})
      setTextoTotalCaixa('')
      setMercadoSelecionado('')
      setOutroMercadoNome('')

      const msgSync =
        resultado.compra.statusSync === 'sincronizada'
          ? 'Compra salva neste celular e preços anônimos enviados.'
          : resultado.sync.modo === 'offline'
            ? 'Compra salva neste celular. Sem sinal agora: o envio anônimo entra automático quando a internet voltar.'
            : 'Compra salva no histórico deste celular.'
      setAvisoSalvo(msgSync)
      setVisao('historico')
      if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
    } finally {
      setSalvandoCompra(false)
    }
  }

  function reusarListaDoHistorico(compra: CompraFechada) {
    const novosItens = prepararReusoLista(compra, gerarUuid).map((item) => ({
      ...item,
      unidade: item.unidade ?? 'un',
      setor: item.setor ?? sugerirSetor(item.nome, nomeListaAtiva),
    }))
    atualizarListaNoStore(() => novosItens)
    setRascunhoPrecos(Object.fromEntries(novosItens.map((i) => [i.id, ''])))
    setDivergencias({})
    setTextoTotalCaixa('')
    setApenasPendentes(false)
    setAvisoSalvo(
      `Lista de ${compra.mercadoNome} pronta para reusar em "${nomeListaAtiva}" (checks zerados e preços anteriores como referência).`,
    )
    setVisao('lista')
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function excluirDoHistorico(clientUuid: string) {
    atualizarHistoricoNoStore((atual) => atual.filter((c) => c.clientUuid !== clientUuid))
  }

  async function sincronizarAgora() {
    setSincronizando(true)
    try {
      await sincronizarFilaPendente()
      recarregarEstadoDoStorage()
    } finally {
      setSincronizando(false)
    }
  }

  const totalBarra = resumo.qtdPegos > 0 ? resumo.totalGondolaPegos : resumo.totalGondolaLista
  const rotuloTotalBarra = resumo.qtdPegos > 0 ? 'Total na gôndola' : 'Total estimado na lista'

  return (
    <div className="space-y-4 pb-32">
      {/* Navegação interna: Lista atual vs Histórico local */}
      {visao !== 'caixa' && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setVisao('lista')}
            aria-pressed={visao === 'lista'}
            className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-semibold transition ${
              visao === 'lista'
                ? 'bg-tinta-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-marca-500'
            }`}
          >
            Lista atual ({itens.length})
          </button>
          <button
            type="button"
            onClick={() => setVisao('historico')}
            aria-pressed={visao === 'historico'}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              visao === 'historico'
                ? 'bg-tinta-900 text-white shadow-sm'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-marca-500'
            }`}
          >
            <span>Histórico salvo ({historico.length})</span>
            {qtdPendentes > 0 && supabaseAtivo() && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                {qtdPendentes} pendente{qtdPendentes > 1 ? 's' : ''}
              </span>
            )}
          </button>
        </div>
      )}

      {resultadoImportacao.tipo === 'valido' && (
        <section
          role="region"
          aria-label="Prévia do backup da lista"
          className="rounded-2xl border-2 border-marca-500 bg-white p-4 shadow-sm sm:p-5"
        >
          <p className="text-xs font-bold uppercase tracking-wide text-marca-800">
            Backup de lista encontrado no link
          </p>
          <h2 className="mt-1 text-lg font-extrabold text-tinta-900">
            {resultadoImportacao.backup.nome}
          </h2>
          <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
            <div>
              <dt className="inline font-semibold text-slate-500">Data do backup: </dt>
              <dd className="inline font-semibold tabular-nums">
                {formatarDataHora(resultadoImportacao.backup.criadoEm)}
              </dd>
            </div>
            <div>
              <dt className="inline font-semibold text-slate-500">Total: </dt>
              <dd className="inline font-semibold tabular-nums">
                {resultadoImportacao.backup.totalItens}{' '}
                {resultadoImportacao.backup.totalItens === 1 ? 'item' : 'itens'}
              </dd>
            </div>
            <div>
              <dt className="inline font-semibold text-slate-500">Pendentes: </dt>
              <dd className="inline font-semibold tabular-nums">
                {resultadoImportacao.backup.qtdPendentes}
              </dd>
            </div>
          </dl>
          <p className="mt-2 text-xs text-slate-600">
            Ao importar, uma nova lista será criada neste aparelho. Suas listas atuais não serão substituídas nem alteradas.
          </p>
          {erroImportacaoLimite && (
            <p role="alert" className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
              {erroImportacaoLimite}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => confirmarImportacaoBackup(resultadoImportacao.backup)}
              className="min-h-[44px] rounded-xl bg-marca-500 px-4 text-sm font-bold text-tinta-900 transition hover:bg-marca-400"
            >
              Importar como nova lista
            </button>
            <button
              type="button"
              onClick={cancelarImportacaoBackup}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
          </div>
        </section>
      )}

      {resultadoImportacao.tipo === 'erro' && (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <div>
            <p className="font-bold">Não foi possível abrir o link de backup</p>
            <p className="mt-0.5 text-xs text-red-800">{resultadoImportacao.mensagem}</p>
          </div>
          <button
            type="button"
            onClick={cancelarImportacaoBackup}
            className="min-h-[44px] shrink-0 rounded-xl border border-red-300 bg-white px-3 text-xs font-bold text-red-900 hover:bg-red-100"
          >
            Fechar
          </button>
        </div>
      )}

      {avisoSalvo && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-marca-200 bg-marca-50 px-4 py-3 text-sm font-medium text-marca-900"
        >
          <span>{avisoSalvo}</span>
          <button
            type="button"
            onClick={() => setAvisoSalvo(null)}
            className="min-h-[44px] px-2 text-xs font-bold text-marca-800 underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* VISÃO 1: LISTA ATIVA NO MERCADO                                     */}
      {/* =================================================================== */}
      {visao === 'lista' && (
        <>
          {/* Seletor de múltiplas listas (Supermercado, Farmácia, Pet Shop...) */}
          <section aria-label="Suas listas" className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {listas.map((lista) => {
                const ativa = lista.id === listaAtivaId
                const pendentesLista = lista.itens.filter((i) => !i.pego).length
                return (
                  <button
                    key={lista.id}
                    type="button"
                    aria-pressed={ativa}
                    onClick={() => {
                      selecionarListaNoStore(lista.id)
                      setAvisoSalvo(null)
                    }}
                    className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-sm font-semibold transition ${
                      ativa
                        ? 'border-marca-600 bg-marca-100 text-marca-900 shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-marca-400'
                    }`}
                  >
                    <span>{lista.nome}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-xs font-bold tabular-nums ${
                        ativa ? 'bg-white/80 text-marca-900' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {pendentesLista}
                    </span>
                  </button>
                )
              })}

              {listas.length < LIMITES_COMPRA.maxListas && (
                <button
                  type="button"
                  onClick={() => setCriandoLista((v) => !v)}
                  aria-expanded={criandoLista}
                  className="min-h-[44px] rounded-xl border border-dashed border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:border-marca-500 hover:text-marca-800"
                >
                  {criandoLista ? 'Fechar' : '+ Nova lista'}
                </button>
              )}

              {listas.length > 1 && listaAtiva && (
                <button
                  type="button"
                  onClick={() => {
                    const nomeRemovida = listaAtiva.nome
                    excluirListaNoStore(listaAtiva.id)
                    setAvisoSalvo(`Lista "${nomeRemovida}" removida.`)
                  }}
                  aria-label={`Excluir lista ${listaAtiva.nome}`}
                  className="ml-auto min-h-[44px] rounded-xl px-2.5 text-xs font-semibold text-slate-500 hover:bg-red-50 hover:text-red-700"
                >
                  Excluir lista
                </button>
              )}
            </div>

            {criandoLista && (
              <div className="rounded-2xl border border-marca-200 bg-white p-3.5 shadow-sm">
                <p className="text-xs font-semibold text-slate-600">Atalhos rápidos:</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {ATALHOS_NOVAS_LISTAS.filter(
                    (sug) => !listas.some((l) => l.nome.toLowerCase() === sug.toLowerCase()),
                  ).map((sug) => (
                    <button
                      key={sug}
                      type="button"
                      onClick={() => criarNovaLista(sug)}
                      className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-tinta-900 hover:border-marca-500 hover:bg-marca-50"
                    >
                      + {sug}
                    </button>
                  ))}
                </div>
                <form onSubmit={handleCriarListaSubmit} className="mt-3 flex flex-wrap gap-2">
                  <label htmlFor="gondola-nova-lista" className="sr-only">
                    Nome da nova lista
                  </label>
                  <input
                    id="gondola-nova-lista"
                    type="text"
                    value={nomeNovaLista}
                    onChange={(e) => setNomeNovaLista(e.target.value)}
                    maxLength={LIMITES_COMPRA.maxNomeLista}
                    placeholder="Ou digite um nome (ex.: Atacarejo, Festa...)"
                    className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm text-tinta-900 placeholder:text-slate-400 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl bg-marca-500 px-4 text-sm font-bold text-tinta-900 hover:bg-marca-400"
                  >
                    Criar lista
                  </button>
                </form>
              </div>
            )}
          </section>

          {/* Formulário de adição rápida com unidade e categoria automática */}
          <form
            onSubmit={adicionarItem}
            aria-label="Adicionar produto na lista"
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="grid gap-2.5 sm:grid-cols-12">
              <div className="sm:col-span-4">
                <label htmlFor="gondola-novo-nome" className="block text-xs font-semibold text-slate-600">
                  Produto
                </label>
                <input
                  id="gondola-novo-nome"
                  ref={campoNomeRef}
                  type="text"
                  value={novoNome}
                  onChange={(e) => alterarNovoNome(e.target.value)}
                  maxLength={LIMITES_COMPRA.maxNomeItem}
                  placeholder="Ex.: Água mineral, picanha, leite..."
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-tinta-900 placeholder:text-slate-400 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                />
              </div>

              <div className="grid grid-cols-12 gap-2 sm:col-span-3">
                <div className="col-span-4">
                  <label htmlFor="gondola-nova-qtd" className="block text-xs font-semibold text-slate-600">
                    Qtd
                  </label>
                  <input
                    id="gondola-nova-qtd"
                    type="text"
                    inputMode="decimal"
                    value={novaQtd}
                    onChange={(e) => setNovaQtd(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-base tabular-nums text-tinta-900 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                  />
                </div>

                <div className="col-span-8">
                  <label htmlFor="gondola-nova-unidade" className="block text-xs font-semibold text-slate-600">
                    Unidade
                  </label>
                  <select
                    id="gondola-nova-unidade"
                    value={novaUnidade}
                    onChange={(e) => {
                      setNovaUnidade(e.target.value as UnidadeItem)
                      setUnidadeAlteradaManual(true)
                    }}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium text-tinta-900 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                  >
                    {UNIDADES_ITEM.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.rotuloSelect}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-2 sm:col-span-5">
                <div className="col-span-7">
                  <label htmlFor="gondola-novo-setor" className="block text-xs font-semibold text-slate-600">
                    Categoria
                  </label>
                  <select
                    id="gondola-novo-setor"
                    value={novoSetor}
                    onChange={(e) => setNovoSetor(e.target.value as 'auto' | SetorMercadoId)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2 text-sm text-tinta-900 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                  >
                    <option value="auto">
                      {novoNome.trim() ? `Auto: ${nomeDoSetor(setorAutoPrevisto)}` : 'Auto: Geral'}
                    </option>
                    {SETORES_MERCADO.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-5">
                  <label htmlFor="gondola-novo-preco" className="block text-xs font-semibold text-slate-600">
                    Preço (opc.)
                  </label>
                  <input
                    id="gondola-novo-preco"
                    type="text"
                    inputMode="decimal"
                    value={novoPreco}
                    onChange={(e) => setNovoPreco(e.target.value)}
                    placeholder="0,00"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-base tabular-nums text-tinta-900 placeholder:text-slate-400 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                  />
                </div>
              </div>

              <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <p className="text-xs text-slate-500">
                  Enter adiciona em sequência e separa por categoria automaticamente.
                </p>
                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-xl bg-marca-500 px-5 text-sm font-bold text-tinta-900 transition hover:bg-marca-400 sm:w-auto"
                >
                  Adicionar
                </button>
              </div>
            </div>
          </form>

          {/* Barra de controles no corredor: Apenas pendentes, Por categoria, Compartilhar, Onde comprar? */}
          {itens.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
              <button
                type="button"
                role="switch"
                aria-checked={apenasPendentes}
                onClick={() => setApenasPendentes((v) => !v)}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3 text-xs font-bold transition ${
                  apenasPendentes
                    ? 'border-marca-600 bg-marca-100 text-marca-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-marca-400'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-2.5 w-2.5 rounded-full ${
                    apenasPendentes ? 'bg-marca-600' : 'bg-slate-400'
                  }`}
                />
                <span>Apenas pendentes</span>
              </button>

              <button
                type="button"
                aria-pressed={agruparPorSetor}
                onClick={() => setAgruparPorSetor((v) => !v)}
                className={`min-h-[44px] rounded-xl border px-3 text-xs font-semibold transition ${
                  agruparPorSetor
                    ? 'border-tinta-900 bg-tinta-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-marca-400'
                }`}
              >
                {agruparPorSetor ? 'Por categoria' : 'Ordem de adição'}
              </button>

              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <button
                  type="button"
                  onClick={gerarBackupListaAtiva}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-tinta-900 hover:border-marca-500 hover:bg-marca-50"
                >
                  Backup desta lista
                </button>

                <button
                  type="button"
                  onClick={() => void copiarListaOrganizada()}
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-tinta-900 hover:border-marca-500 hover:bg-marca-50"
                >
                  Copiar lista
                </button>

                <a
                  href={urlWhatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-marca-300 bg-marca-50 px-3 text-xs font-bold text-marca-900 hover:bg-marca-100"
                >
                  WhatsApp
                </a>

                {onAbrirComparador && (
                  <button
                    type="button"
                    onClick={onAbrirComparador}
                    className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-tinta-900 hover:border-marca-500 hover:bg-marca-50"
                  >
                    Onde comprar?
                  </button>
                )}
              </div>
            </div>
          )}

          {backupGerado && backupGerado.listaId === listaAtivaId && (
            <section
              role="region"
              aria-label="Link de backup desta lista"
              className="rounded-2xl border border-marca-300 bg-marca-50/70 p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-tinta-900">
                    Backup da lista &quot;{backupGerado.nomeLista}&quot; ({backupGerado.totalItens}{' '}
                    {backupGerado.totalItens === 1 ? 'item' : 'itens'})
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">
                    Este link salva apenas esta lista (não inclui outras listas nem o histórico) dentro do próprio
                    endereço, sem enviar ao servidor.{' '}
                    <strong className="font-semibold text-tinta-900">
                      Atenção: quem tiver este link consegue ver os itens desta lista.
                    </strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBackupGerado(null)}
                  className="min-h-[44px] px-2 text-xs font-bold text-slate-600 underline"
                >
                  Fechar
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void compartilharLinkBackup(backupGerado.url)}
                  className="min-h-[44px] rounded-xl bg-marca-500 px-4 text-xs font-bold text-tinta-900 hover:bg-marca-400"
                >
                  Compartilhar link
                </button>
                <button
                  type="button"
                  onClick={() => void copiarLinkBackup(backupGerado.url)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-tinta-900 hover:border-marca-500 hover:bg-white"
                >
                  Copiar link
                </button>
              </div>

              {backupGerado.feedbackCopia && (
                <p role="status" className="mt-2 text-xs font-semibold text-marca-900">
                  {backupGerado.feedbackCopia}
                </p>
              )}

              <label htmlFor="gondola-link-backup" className="sr-only">
                Endereço do backup desta lista
              </label>
              <input
                id="gondola-link-backup"
                type="text"
                readOnly
                value={backupGerado.url}
                onFocus={(e) => e.currentTarget.select()}
                className="mt-2 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-700"
              />
            </section>
          )}

          {itens.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
              <p className="text-base font-bold text-tinta-900">
                A lista &quot;{nomeListaAtiva}&quot; está vazia
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
                Digite qualquer produto acima: o Mercavel separa por categoria do mercado, soma o total na gôndola e ajuda a conferir no caixa. Funciona mesmo sem internet.
              </p>
              {historico.length > 0 && (
                <button
                  type="button"
                  onClick={() => setVisao('historico')}
                  className="mt-4 min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-tinta-900 hover:border-marca-500 hover:bg-marca-50"
                >
                  Reusar uma compra do histórico ({historico.length})
                </button>
              )}
            </div>
          ) : itensVisiveis.length === 0 ? (
            <div className="rounded-2xl border border-marca-200 bg-marca-50/60 px-5 py-8 text-center">
              <p className="text-base font-bold text-marca-900">
                Todos os {resumo.totalItens} itens já foram pegos!
              </p>
              <p className="mt-1 text-sm text-slate-700">
                Desative &quot;Apenas pendentes&quot; para revisar os itens marcados ou siga direto para conferir no caixa.
              </p>
              <button
                type="button"
                onClick={() => setApenasPendentes(false)}
                className="mt-3 min-h-[44px] rounded-xl border border-marca-400 bg-white px-4 text-xs font-bold text-marca-900 hover:bg-marca-50"
              >
                Mostrar todos os itens ({resumo.totalItens})
              </button>
            </div>
          ) : agruparPorSetor ? (
            <div className="space-y-4" aria-label="Itens agrupados por categoria">
              {apenasPendentes && resumo.qtdPegos > 0 && (
                <p className="text-xs font-medium text-slate-600">
                  Mostrando {itensVisiveis.length} pendente{itensVisiveis.length === 1 ? '' : 's'} ({resumo.qtdPegos}{' '}
                  {resumo.qtdPegos === 1 ? 'pego oculto' : 'pegos ocultos'}).
                </p>
              )}

              {gruposPorSetor.map((grupo) => (
                <section key={grupo.setor} aria-labelledby={`setor-${grupo.setor}`} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-l-4 border-marca-500 bg-slate-100/90 px-3 py-2">
                    <h2
                      id={`setor-${grupo.setor}`}
                      className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-tinta-900"
                    >
                      <span>{grupo.nome}</span>
                      <span className="font-semibold normal-case tracking-normal text-slate-600">
                        · {grupo.itens.length} {grupo.itens.length === 1 ? 'item' : 'itens'}
                      </span>
                    </h2>
                    {grupo.qtdPegos > 0 && (
                      <span className="text-xs font-semibold tabular-nums text-slate-600">
                        {grupo.qtdPendentes === 0
                          ? 'Tudo pego'
                          : `${grupo.qtdPendentes} pendente${grupo.qtdPendentes === 1 ? '' : 's'}`}
                      </span>
                    )}
                  </div>

                  <ul className="space-y-2.5" aria-label={`Itens da categoria ${grupo.nome}`}>
                    {grupo.itens.map((item) => (
                      <ItemListaCard
                        key={item.id}
                        item={item}
                        textoPreco={rascunhoPrecos[item.id] ?? formatarCampoPreco(item.precoGondola)}
                        mostrarTagSetor={false}
                        onAlternarPego={alternarPego}
                        onAlterarQuantidade={alterarQuantidade}
                        onAlterarPreco={alterarPrecoGondola}
                        onAlternarModoPreco={alternarModoPreco}
                        onSalvarEdicao={salvarEdicaoItem}
                        onRemover={removerItem}
                      />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <ul className="space-y-2.5" aria-label="Itens da lista de compras">
              {itensVisiveis.map((item) => (
                <ItemListaCard
                  key={item.id}
                  item={item}
                  textoPreco={rascunhoPrecos[item.id] ?? formatarCampoPreco(item.precoGondola)}
                  mostrarTagSetor
                  onAlternarPego={alternarPego}
                  onAlterarQuantidade={alterarQuantidade}
                  onAlterarPreco={alterarPrecoGondola}
                  onAlternarModoPreco={alternarModoPreco}
                  onSalvarEdicao={salvarEdicaoItem}
                  onRemover={removerItem}
                />
              ))}
            </ul>
          )}

          {/* Barra fixa inferior no celular/desktop */}
          {itens.length > 0 && (
            <div className="fixed inset-x-0 bottom-0 z-40 border-t border-marca-200 bg-white/95 shadow-[0_-4px_16px_rgba(11,27,42,0.08)] backdrop-blur-sm">
              <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-600">
                    Itens pegos ({resumo.qtdPegos}/{resumo.totalItens}) · {rotuloTotalBarra}
                  </p>
                  <p className="text-lg font-extrabold tabular-nums text-tinta-900">
                    {brl(totalBarra)}
                    {resumo.qtdPegos > 0 && resumo.pegosSemPreco > 0 && (
                      <span className="ml-1.5 text-xs font-medium text-slate-500">
                        ({resumo.pegosSemPreco} sem preço)
                      </span>
                    )}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={abrirConferenciaCaixa}
                  className="min-h-[46px] shrink-0 rounded-xl bg-marca-500 px-4 text-sm font-bold text-tinta-900 shadow-sm transition hover:bg-marca-400 sm:px-5"
                >
                  Fechar compra / Conferir no caixa
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* =================================================================== */}
      {/* VISÃO 2: CONFERÊNCIA NO CAIXA (GÔNDOLA × CAIXA)                     */}
      {/* =================================================================== */}
      {visao === 'caixa' && (
        <form onSubmit={fecharESalvarCompra} className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-tinta-900">Conferir no caixa (Gôndola × Caixa)</h2>
              <p className="text-sm text-slate-600">
                Lista &quot;{nomeListaAtiva}&quot;: escolha o mercado, marque só o que passou diferente no caixa e salve no seu histórico.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setVisao('lista')}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-tinta-900 hover:border-marca-500"
            >
              ← Voltar para a lista
            </button>
          </div>

          {usandoTodosSemCheck && (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
              Nenhum item foi marcado como pego, então incluímos todos os {itensParaCaixa.length} itens da sua lista nesta conferência.
            </p>
          )}

          {/* 1. Seleção do mercado (obrigatória) */}
          <fieldset className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <legend className="px-1 text-sm font-bold text-tinta-900">
              1. Em qual mercado você comprou? <span className="text-red-700">*</span>
            </legend>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MERCADOS_CASCAVEL.map((m) => {
                const ativo = mercadoSelecionado === m.slug
                return (
                  <button
                    key={m.slug}
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => {
                      setMercadoSelecionado(m.slug)
                      setErroFechamento(null)
                    }}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-sm font-semibold transition ${
                      ativo
                        ? 'border-marca-600 bg-marca-100 text-marca-900 ring-2 ring-marca-300'
                        : 'border-slate-200 bg-white text-tinta-900 hover:border-marca-400'
                    }`}
                  >
                    {m.shortName}
                  </button>
                )
              })}
              <button
                type="button"
                aria-pressed={mercadoSelecionado === OUTRO_MERCADO_ID}
                onClick={() => {
                  setMercadoSelecionado(OUTRO_MERCADO_ID)
                  setErroFechamento(null)
                }}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-sm font-semibold transition ${
                  mercadoSelecionado === OUTRO_MERCADO_ID
                    ? 'border-marca-600 bg-marca-100 text-marca-900 ring-2 ring-marca-300'
                    : 'border-slate-200 bg-white text-tinta-900 hover:border-marca-400'
                }`}
              >
                Outro mercado
              </button>
            </div>

            {mercadoSelecionado === OUTRO_MERCADO_ID && (
              <div className="mt-3">
                <label htmlFor="gondola-outro-mercado" className="block text-xs font-semibold text-slate-600">
                  Nome do mercado
                </label>
                <input
                  id="gondola-outro-mercado"
                  type="text"
                  value={outroMercadoNome}
                  onChange={(e) => setOutroMercadoNome(e.target.value)}
                  maxLength={LIMITES_COMPRA.maxMercadoNome}
                  placeholder="Ex.: Mercado do Bairro, Açougue..."
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-base text-tinta-900 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                />
              </div>
            )}
          </fieldset>

          {/* 2. Conferência item por item */}
          <section aria-labelledby="conferencia-itens-titulo" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 id="conferencia-itens-titulo" className="text-sm font-bold text-tinta-900">
              2. Conferir itens no caixa
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              Toque em &quot;Deu diferente no caixa&quot; só nos produtos em que o valor cobrado não bateu com a gôndola.
            </p>

            <ul className="mt-3 divide-y divide-slate-100">
              {itensParaCaixa.map((item, idx) => {
                const div = divergencias[item.id]
                const aberto = Boolean(div?.divergente)
                const calculado = conferencia.itens[idx]
                const diff = calculado?.divergenciaValor ?? 0
                const unidadeItem: UnidadeItem = item.unidade ?? 'un'
                const qtdUnidade = formatarQuantidadeUnidade(item.quantidade, unidadeItem)
                return (
                  <li key={item.id} className="py-3 first:pt-1 last:pb-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-tinta-900">
                          {qtdUnidade} · {item.nome}
                        </p>
                        <p className="text-xs text-slate-600 tabular-nums">
                          Gôndola:{' '}
                          {item.precoGondola !== null
                            ? item.quantidade !== 1 && item.modoPreco === 'unitario'
                              ? `${qtdUnidade} × ${brl(item.precoGondola)} = ${brl(subtotalGondolaItem(item))}`
                              : brl(subtotalGondolaItem(item))
                            : 'sem preço anotado'}
                        </p>
                      </div>

                      <button
                        type="button"
                        aria-pressed={aberto}
                        onClick={() => alternarDivergenciaItem(item)}
                        className={`min-h-[44px] shrink-0 rounded-xl border px-3 text-xs font-bold transition ${
                          aberto
                            ? 'border-red-300 bg-red-50 text-red-800'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-amber-500 hover:bg-amber-50'
                        }`}
                      >
                        {aberto ? 'Divergência marcada' : 'Deu diferente no caixa'}
                      </button>
                    </div>

                    {aberto && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                        <label htmlFor={`caixa-preco-${item.id}`} className="text-xs font-semibold text-tinta-900">
                          Preço no caixa ({item.quantidade !== 1 && item.modoPreco === 'unitario' ? `por ${rotuloPorUnidade(unidadeItem)}` : 'total'}):
                        </label>
                        <div className="flex w-36 items-center gap-1 rounded-xl border border-amber-300 bg-white px-2.5">
                          <span className="text-xs font-semibold text-slate-500">R$</span>
                          <input
                            id={`caixa-preco-${item.id}`}
                            type="text"
                            inputMode="decimal"
                            value={div?.textoPrecoCaixa ?? ''}
                            onChange={(e) => alterarPrecoCaixaItem(item.id, e.target.value)}
                            placeholder="0,00"
                            className="min-h-[44px] w-full bg-transparent text-sm font-bold tabular-nums text-tinta-900 focus:outline-none"
                          />
                        </div>

                        {calculado && (
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${
                              diff > 0
                                ? 'bg-red-100 text-red-800'
                                : diff < 0
                                  ? 'bg-marca-100 text-marca-900'
                                  : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {diff > 0
                              ? `${formatarDiferenca(diff)} a mais no caixa`
                              : diff < 0
                                ? `${formatarDiferenca(diff)} a menos no caixa`
                                : 'Mesmo preço'}
                          </span>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>

          {/* 3. Total pago no cupom (opcional) + Resumo Gôndola × Caixa */}
          <section aria-labelledby="resumo-caixa-titulo" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 id="resumo-caixa-titulo" className="text-sm font-bold text-tinta-900">
              3. Resumo Gôndola × Caixa
            </h3>

            <div className="mt-3">
              <label htmlFor="gondola-total-cupom" className="block text-xs font-semibold text-slate-600">
                Total pago no cupom / caixa (opcional)
              </label>
              <div className="mt-1 flex max-w-xs items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 focus-within:border-marca-500 focus-within:ring-2 focus-within:ring-marca-200">
                <span className="text-sm font-semibold text-slate-500">R$</span>
                <input
                  id="gondola-total-cupom"
                  type="text"
                  inputMode="decimal"
                  value={textoTotalCaixa}
                  onChange={(e) => setTextoTotalCaixa(e.target.value)}
                  placeholder={formatarCampoPreco(conferencia.totalCaixaCalculado)}
                  className="min-h-[44px] w-full bg-transparent text-base font-bold tabular-nums text-tinta-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Preencha se quiser registrar o valor final do cupom ou conferir se a soma dos itens bateu.
              </p>
            </div>

            <dl className="mt-4 grid gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <dt className="text-xs font-semibold text-slate-600">Total na gôndola</dt>
                <dd className="mt-0.5 text-lg font-extrabold tabular-nums text-tinta-900">
                  {brl(conferencia.totalGondola)}
                </dd>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <dt className="text-xs font-semibold text-slate-600">Total no caixa</dt>
                <dd className="mt-0.5 text-lg font-extrabold tabular-nums text-tinta-900">
                  {brl(conferencia.totalCaixa)}
                </dd>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  conferencia.divergenciaTotal > 0
                    ? 'border-red-200 bg-red-50'
                    : 'border-marca-200 bg-marca-50'
                }`}
              >
                <dt
                  className={`text-xs font-semibold ${
                    conferencia.divergenciaTotal > 0 ? 'text-red-800' : 'text-marca-900'
                  }`}
                >
                  Diferença total ({conferencia.qtdDivergentes}{' '}
                  {conferencia.qtdDivergentes === 1 ? 'item divergente' : 'itens divergentes'})
                </dt>
                <dd
                  className={`mt-0.5 text-lg font-extrabold tabular-nums ${
                    conferencia.divergenciaTotal > 0 ? 'text-red-800' : 'text-marca-800'
                  }`}
                >
                  {conferencia.divergenciaTotal > 0
                    ? `${formatarDiferenca(conferencia.divergenciaTotal)} a mais`
                    : conferencia.divergenciaTotal < 0
                      ? `${formatarDiferenca(conferencia.divergenciaTotal)} a menos`
                      : 'Bateu certo (R$ 0,00)'}
                </dd>
              </div>
            </dl>

            {conferencia.diferencaCupomVsItens !== null && conferencia.diferencaCupomVsItens !== 0 && (
              <p className="mt-2.5 text-xs font-medium text-amber-900">
                Nota: o cupom informado difere em {formatarDiferenca(conferencia.diferencaCupomVsItens)} da soma dos itens marcados acima.
              </p>
            )}
          </section>

          {erroFechamento && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
              {erroFechamento}
            </p>
          )}

          {/* Aviso curto e transparente de privacidade */}
          <p className="text-xs leading-relaxed text-slate-600">
            Sua lista e seu histórico ficam salvos só neste celular, sem cadastro. Os preços anônimos do mercado informado ajudam a manter os preços de Cascavel atualizados.
          </p>

          <button
            type="submit"
            disabled={salvandoCompra}
            className="min-h-[48px] w-full rounded-xl bg-marca-500 px-5 text-base font-bold text-tinta-900 shadow-sm transition hover:bg-marca-400 disabled:opacity-60"
          >
            {salvandoCompra ? 'Salvando compra...' : 'Salvar compra'}
          </button>
        </form>
      )}

      {/* =================================================================== */}
      {/* VISÃO 3: HISTÓRICO LOCAL DE COMPRAS FECHADAS                        */}
      {/* =================================================================== */}
      {visao === 'historico' && (
        <section aria-labelledby="historico-compras-titulo" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="historico-compras-titulo" className="text-lg font-bold text-tinta-900">
                Histórico de compras neste aparelho
              </h2>
              <p className="text-xs text-slate-600">
                Privado no seu navegador, sem login. Toque em &quot;Reusar lista&quot; para montar a próxima compra mais rápido.
              </p>
            </div>
            {qtdPendentes > 0 && supabaseAtivo() && (
              <button
                type="button"
                onClick={sincronizarAgora}
                disabled={sincronizando}
                className="min-h-[44px] rounded-xl border border-amber-300 bg-amber-50 px-3.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
              >
                {sincronizando ? 'Sincronizando...' : `Reenviar ${qtdPendentes} pendente${qtdPendentes > 1 ? 's' : ''}`}
              </button>
            )}
          </div>

          {historico.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
              <p className="text-base font-bold text-tinta-900">Nenhuma compra fechada ainda</p>
              <p className="mt-1 text-sm text-slate-600">
                Quando você conferir uma lista no caixa e salvar, ela aparece aqui com o mercado e as diferenças encontradas.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {historico.map((compra) => {
                const badge = rotuloSync(compra.statusSync)
                const cobrouMais = compra.divergenciaTotal > 0
                return (
                  <li
                    key={compra.clientUuid}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-tinta-900">{compra.mercadoNome}</h3>
                        <p className="text-xs text-slate-500">
                          {formatarDataHora(compra.fechadaEm)} · {compra.qtdItens}{' '}
                          {compra.qtdItens === 1 ? 'item' : 'itens'}
                        </p>
                      </div>
                      <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.classe}`}>
                        {badge.texto}
                      </span>
                    </div>

                    <dl className="mt-3 grid grid-cols-3 gap-2 text-center sm:text-left">
                      <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                        <dt className="text-[11px] font-semibold text-slate-500">Gôndola</dt>
                        <dd className="text-sm font-bold tabular-nums text-tinta-900">
                          {brl(compra.totalGondola)}
                        </dd>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-2.5 py-2">
                        <dt className="text-[11px] font-semibold text-slate-500">Caixa</dt>
                        <dd className="text-sm font-bold tabular-nums text-tinta-900">
                          {brl(compra.totalCaixa)}
                        </dd>
                      </div>
                      <div
                        className={`rounded-xl px-2.5 py-2 ${
                          cobrouMais ? 'bg-red-50 text-red-800' : 'bg-marca-50 text-marca-900'
                        }`}
                      >
                        <dt className="text-[11px] font-semibold opacity-80">Diferença</dt>
                        <dd className="text-sm font-extrabold tabular-nums">
                          {formatarDiferenca(compra.divergenciaTotal)}
                        </dd>
                      </div>
                    </dl>

                    {compra.qtdDivergentes > 0 && (
                      <p className="mt-2 text-xs font-semibold text-red-800">
                        {compra.qtdDivergentes}{' '}
                        {compra.qtdDivergentes === 1 ? 'item deu diferente no caixa' : 'itens deram diferente no caixa'}
                      </p>
                    )}

                    <details className="mt-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs">
                      <summary className="cursor-pointer font-semibold text-tinta-900">
                        Ver itens ({compra.itens.length})
                      </summary>
                      <ul className="mt-2 divide-y divide-slate-200/70">
                        {compra.itens.map((item, idx) => (
                          <li key={`${compra.clientUuid}-${idx}`} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                            <span className="font-medium text-tinta-900">
                              {formatarQuantidadeUnidade(item.quantidade, item.unidade ?? 'un')} · {item.nomeItem}
                            </span>
                            <span className="tabular-nums text-slate-700">
                              Gôndola {brl(item.subtotalGondola)}
                              {item.divergente && (
                                <strong className={item.divergenciaValor > 0 ? ' text-red-700' : ' text-marca-800'}>
                                  {' '}
                                  · Caixa {brl(item.subtotalCaixa)} ({formatarDiferenca(item.divergenciaValor)})
                                </strong>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => reusarListaDoHistorico(compra)}
                        className="min-h-[44px] rounded-xl bg-marca-500 px-4 text-xs font-bold text-tinta-900 hover:bg-marca-400"
                      >
                        Reusar lista
                      </button>
                      <button
                        type="button"
                        onClick={() => excluirDoHistorico(compra.clientUuid)}
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:border-red-300 hover:text-red-700"
                      >
                        Apagar
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
