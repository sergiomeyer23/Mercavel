'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import { useCesta } from '../../context/BasketContext'
import type { ItemCesta } from '../../context/BasketContext'
import { registrarEvento } from '../../eventos'
import { ID_LISTA_MAVI, selecionarListaNoStore, sincronizarListaMaviNoStore } from '../../gondola/store'
import {
  CHAVE_ESPELHO_MAVI,
  CHAVE_ESTADO_MAVI,
  IMAGEM_EXPRESSAO,
  formatarCentavos,
  formatarDataColeta,
  itensParaCesta,
  itensParaListaCompras,
  lerEstadoGuardado,
  rotuloQuantidade,
  sincronizarCesta,
} from '../../mavi/cliente'
import { estadoVazio } from '../../mavi/contratos'
import type {
  CardMavi,
  EstadoMavi,
  ExpressaoMavi,
  LinhaCard,
  OfertaCard,
  OperacaoEditarLista,
  PedidoConversa,
  RespostaConversa,
} from '../../mavi/contratos'
import { lerOuCriarSessao } from '../../mavi/sessao-anonima'
import { EVENTO_ABRIR_MAVI } from './evento-widget'
import { separarNomeMedida } from './rotulo-item-lista'
import { criarTravaDeRajada } from './trava-de-rajada'

// Fase 2: a Mavi visível. Entrada na home, painel de conversa e lista
// editável fora do chat. O cliente só guarda estado e desenha cards; quem
// resolve produto, preço e total é o endpoint determinístico.

type CardLista = Extract<CardMavi, { tipo: 'lista' }>
type CardTotais = Extract<CardMavi, { tipo: 'totais' }>
type EscolhaDeOpcao = NonNullable<PedidoConversa['escolha']>
type AcaoNaLista = OperacaoEditarLista | ({ tipo: 'escolher_opcao' } & EscolhaDeOpcao)

interface MensagemChat {
  id: string
  autor: 'pessoa' | 'mavi'
  texto: string
}

const SUGESTOES = [
  'arroz 5kg, feijão carioca 1kg, 2 leites, café 500g',
  'fralda',
  'o que tem na minha lista?',
  'comparar minha lista',
  'como funciona?',
]

const SAUDACAO =
  'Oi! Eu sou a Mavi. Me manda os produtos do jeito que você fala — tipo “arroz 5kg, 2 leites e café 500g” — que eu monto sua lista de compras. Quando ela estiver pronta, você toca em Comparar preços e eu busco cada item nos mercados de Cascavel.'

function novoId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `mavi-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function lerEspelho(): ItemCesta[] {
  try {
    const dados = JSON.parse(localStorage.getItem(CHAVE_ESPELHO_MAVI) ?? '[]') as unknown
    if (!Array.isArray(dados)) return []
    return dados.filter(
      (i): i is ItemCesta =>
        !!i && typeof i === 'object' && typeof i.productId === 'string' && typeof i.qtd === 'number',
    )
  } catch {
    return []
  }
}

export function MaviEntradaHome() {
  function abrir() {
    registrarEvento('mavi_aberta', { origem: 'home' })
    window.dispatchEvent(new Event(EVENTO_ABRIR_MAVI))
  }

  return (
    <section
      aria-labelledby="mavi-titulo"
      className="mt-5 flex max-w-2xl items-center gap-4 rounded-3xl border border-marca-200 bg-gradient-to-br from-marca-50 to-white p-4 shadow-sm sm:p-5"
    >
      <Image
        src="/mavi/oficial.svg"
        alt="Mavi, assistente de compras do Mercavel, segurando lápis e prancheta de lista"
        width={420}
        height={298}
        className="h-24 w-24 shrink-0 object-contain sm:h-32 sm:w-32"
        priority
        unoptimized
      />
      <div className="min-w-0">
        <h2 id="mavi-titulo" className="text-xl font-extrabold tracking-tight text-tinta-900 sm:text-2xl">
          Bora montar sua lista?
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-700 sm:text-base">
          A Mavi monta sua lista de compras pela conversa. Depois você compara os preços nos mercados. É
          grátis e sem cadastro.
        </p>
        <button
          type="button"
          onClick={abrir}
          className="mt-3 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-marca-500 px-5 py-2.5 text-sm font-bold text-tinta-900 shadow-sm hover:bg-marca-400 sm:text-base"
        >
          Montar com a Mavi
        </button>
      </div>
    </section>
  )
}

export function MaviPagina() {
  return (
    <main className="mx-auto flex w-full min-w-0 max-w-6xl flex-col px-3 py-4 sm:px-6 sm:py-6">
      <Link
        href="/"
        className="mb-3 inline-flex min-h-[44px] items-center text-sm font-semibold text-marca-700"
      >
        ← Voltar para o Mercavel
      </Link>
      {/* 10rem é o chrome medido acima do painel nesta rota (cabeçalho do site,
          respiros e o link de voltar): sem descontar, o painel passava da dobra
          e o campo de mensagem sumia da tela, principalmente no celular. */}
      <div className="flex h-[calc(100dvh-10rem)] min-w-0 flex-col overflow-hidden rounded-3xl border border-slate-200 bg-[#f5f8f7] shadow-sm">
        <PainelMavi />
      </div>
    </main>
  )
}

interface PropsPainelMavi {
  aoFechar?: () => void
  focarCampo?: boolean
}

export function PainelMavi({ aoFechar, focarCampo = false }: PropsPainelMavi) {
  const cesta = useCesta()
  const cestaRef = useRef(cesta)
  useEffect(() => {
    cestaRef.current = cesta
  }, [cesta])

  const [estado, setEstado] = useState<EstadoMavi>(() => estadoVazio())
  const [mensagens, setMensagens] = useState<MensagemChat[]>([
    { id: 'saudacao', autor: 'mavi', texto: SAUDACAO },
  ])
  const [cardLista, setCardLista] = useState<CardLista | null>(null)
  const [cardTotais, setCardTotais] = useState<CardTotais | null>(null)
  const [cardsExtras, setCardsExtras] = useState<CardMavi[]>([])
  const [expressao, setExpressao] = useState<ExpressaoMavi>('lista-vazia')
  const [modo, setModo] = useState<RespostaConversa['modo']>('deterministico')
  const [carregando, setCarregando] = useState(false)
  const [aba, setAba] = useState<'conversa' | 'lista'>('conversa')
  const [comparacaoVisivel, setComparacaoVisivel] = useState(false)
  const [texto, setTexto] = useState('')
  const sessaoRef = useRef<string | undefined>(undefined)
  const espelhoRef = useRef<ItemCesta[]>([])
  const assinaturaListaRef = useRef('')
  const campoRef = useRef<HTMLTextAreaElement>(null)
  const fimChatRef = useRef<HTMLDivElement>(null)
  const iniciouRef = useRef(false)
  const travaAcaoRef = useRef(criarTravaDeRajada())
  const travaMensagemRef = useRef(criarTravaDeRajada())
  // Último estado que este painel leu ou gravou; undefined até a primeira leitura.
  const estadoGravadoRef = useRef<string | null | undefined>(undefined)
  // Em /mavi existem dois painéis (o da página e o do widget, escondido): id fixo se repetiria.
  const campoId = useId()

  const aplicarResposta = useCallback(
    (resposta: RespostaConversa, opcoes: { silencioso?: boolean; mostrarComparacao?: boolean } = {}) => {
      setEstado(resposta.estado)
      setExpressao(resposta.expressao)
      setModo(resposta.modo)
      try {
        const estadoNovo = JSON.stringify(resposta.estado)
        localStorage.setItem(CHAVE_ESTADO_MAVI, estadoNovo)
        estadoGravadoRef.current = estadoNovo
      } catch {
        // sem armazenamento, a lista continua na sessão
      }

      const lista = resposta.cards.find((c): c is CardLista => c.tipo === 'lista')
      if (lista) setCardLista(lista)
      else if (resposta.estado.linhas.length === 0) setCardLista(null)
      const totais = resposta.cards.find((c): c is CardTotais => c.tipo === 'totais')
      if (totais) setCardTotais(totais)
      else if (resposta.estado.linhas.length === 0) setCardTotais(null)
      setCardsExtras(resposta.cards.filter((c) => c.tipo !== 'lista' && c.tipo !== 'totais'))

      // Lista primeiro, comparação depois: preço só aparece no clique em
      // Comparar preços (ou pedido explícito). Mudou a lista, a comparação
      // antiga sai de cena até comparar de novo.
      const assinatura = JSON.stringify(
        resposta.estado.linhas.map((l) => [l.pedido.linhaId, l.pedido.quantidadeCompra, l.estado]),
      )
      if (opcoes.mostrarComparacao) setComparacaoVisivel(true)
      else if (assinatura !== assinaturaListaRef.current) setComparacaoVisivel(false)
      assinaturaListaRef.current = assinatura

      // A lista da Mavi é a lista de compras do cliente no Mercavel.
      sincronizarListaMaviNoStore(lista ? itensParaListaCompras(lista.linhas) : [])

      const espelhoNovo = itensParaCesta(resposta.estado)
      const cestaNova = sincronizarCesta(cestaRef.current.itens, espelhoRef.current, espelhoNovo)
      espelhoRef.current = espelhoNovo
      try {
        localStorage.setItem(CHAVE_ESPELHO_MAVI, JSON.stringify(espelhoNovo))
      } catch {
        // idem
      }
      cestaRef.current.substituir(cestaNova)

      if (!opcoes.silencioso && resposta.texto) {
        setMensagens((atual) => [...atual, { id: novoId(), autor: 'mavi', texto: resposta.texto }])
      }
    },
    [],
  )

  const enviarPedido = useCallback(
    async (
      pedido: Omit<PedidoConversa, 'versao' | 'idMensagem' | 'sessaoId'>,
      opcoes: { silencioso?: boolean; mostrarComparacao?: boolean } = {},
    ) => {
      setCarregando(true)
      const controle = new AbortController()
      const timer = setTimeout(() => controle.abort(), 20000)
      try {
        const respostaHttp = await fetch('/api/mavi/conversa', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            versao: 1,
            idMensagem: novoId(),
            sessaoId: sessaoRef.current,
            ...pedido,
          } satisfies PedidoConversa),
          signal: controle.signal,
        })
        if (!respostaHttp.ok) throw new Error(`http_${respostaHttp.status}`)
        const resposta = (await respostaHttp.json()) as RespostaConversa
        aplicarResposta(resposta, opcoes)
        return resposta
      } catch {
        setExpressao('modo-manual')
        setModo('manual')
        setCardsExtras([{ tipo: 'modo_manual', motivo: 'erro_recuperavel' }])
        if (!opcoes.silencioso) {
          setMensagens((atual) => [
            ...atual,
            {
              id: novoId(),
              autor: 'mavi',
              texto:
                'Não consegui falar com a base agora. Sua lista ficou guardada aqui — você pode buscar e montar na mão enquanto isso.',
            },
          ])
        }
        return null
      } finally {
        clearTimeout(timer)
        setCarregando(false)
      }
    },
    [aplicarResposta],
  )

  useEffect(() => {
    if (iniciouRef.current) return
    iniciouRef.current = true
    // localStorage é sistema externo: lê depois da hidratação, sem divergir do servidor
    queueMicrotask(() => {
      try {
        sessaoRef.current = lerOuCriarSessao(localStorage)
        espelhoRef.current = lerEspelho()
        estadoGravadoRef.current = localStorage.getItem(CHAVE_ESTADO_MAVI)
        const guardado = lerEstadoGuardado(estadoGravadoRef.current)
        if (guardado && guardado.linhas.length > 0) {
          setEstado(guardado)
          setExpressao('lista-montada')
          setMensagens([
            {
              id: 'retorno',
              autor: 'mavi',
              texto: `Oi de novo! Sua lista de compras com ${guardado.linhas.length} ${guardado.linhas.length === 1 ? 'item' : 'itens'} continua aqui. Quer acrescentar alguma coisa ou tocar em Comparar preços?`,
            },
          ])
          void enviarPedido({ acao: 'recalcular', mensagem: null, estado: guardado }, { silencioso: true })
        }
      } catch {
        // armazenamento indisponível: começa do zero
      }
    })
  }, [enviarPedido])

  // O widget esconde o painel sem desmontar: cada reabertura volta a focar o campo e o fim da
  // conversa, que não rola enquanto está escondida.
  useEffect(() => {
    if (!focarCampo) return
    campoRef.current?.focus({ preventScroll: true })
    fimChatRef.current?.scrollIntoView({ block: 'end' })
  }, [focarCampo])

  // Escondido, o painel do widget não vê o que mudou em /mavi: sem reler a lista ao reabrir, a
  // próxima mensagem gravaria a lista antiga por cima da nova.
  useEffect(() => {
    if (!focarCampo) return
    queueMicrotask(() => {
      try {
        const gravado = localStorage.getItem(CHAVE_ESTADO_MAVI)
        if (estadoGravadoRef.current === undefined || gravado === estadoGravadoRef.current) return
        const guardado = lerEstadoGuardado(gravado)
        if (!guardado) return
        estadoGravadoRef.current = gravado
        espelhoRef.current = lerEspelho()
        setEstado(guardado)
        if (guardado.linhas.length === 0) setCardLista(null)
        void enviarPedido({ acao: 'recalcular', mensagem: null, estado: guardado }, { silencioso: true })
      } catch {
        // armazenamento indisponível: o painel segue com a lista que já tem
      }
    })
  }, [focarCampo, enviarPedido])

  useEffect(() => {
    fimChatRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [mensagens, cardsExtras, carregando])

  async function enviarMensagem(mensagemBruta: string) {
    const mensagem = mensagemBruta.trim()
    if (!mensagem || carregando) return
    if (!travaMensagemRef.current.permitir(mensagem)) return
    setTexto('')
    setAba('conversa')
    setMensagens((atual) => [...atual, { id: novoId(), autor: 'pessoa', texto: mensagem }])
    registrarEvento('mavi_mensagem_enviada', {
      caracteres: mensagem.length,
      itensNaLista: estado.linhas.length,
    })
    const pediuComparacao =
      estado.linhas.length > 0 &&
      /\b(comparar|compara|total|mais barato|onde sai|menor preco|menores precos)\b/i.test(
        mensagem.normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
      )
    const resposta = await enviarPedido(
      { acao: 'mensagem', mensagem, estado },
      { mostrarComparacao: pediuComparacao },
    )
    if (resposta && pediuComparacao) setAba('lista')
    if (resposta && resposta.estado.linhas.length > 0) {
      registrarEvento('mavi_lista_montada', { itens: resposta.estado.linhas.length, modo: resposta.modo })
    }
  }

  function aoEnviar(e: FormEvent) {
    e.preventDefault()
    void enviarMensagem(texto)
  }

  function aoTeclar(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void enviarMensagem(texto)
    }
  }

  function compararPrecos() {
    if (carregando || estado.linhas.length === 0) return
    setAba('lista')
    void enviarPedido(
      { acao: 'recalcular', mensagem: null, estado },
      { silencioso: true, mostrarComparacao: true },
    )
  }

  function podeAgirNaLista(acao: AcaoNaLista): boolean {
    return !carregando && travaAcaoRef.current.permitir(JSON.stringify(acao))
  }

  // Ação na lista é silenciosa: o painel já mostra o resultado, e o chat fica só para conversa.
  function escolherOpcao(linhaId: string, produtoId: string) {
    if (!podeAgirNaLista({ tipo: 'escolher_opcao', linhaId, produtoId })) return
    registrarEvento('mavi_opcao_escolhida')
    void enviarPedido(
      { acao: 'escolher_opcao', mensagem: null, estado, escolha: { linhaId, produtoId } },
      { silencioso: true },
    )
  }

  function editar(operacao: OperacaoEditarLista) {
    if (!podeAgirNaLista(operacao)) return
    void enviarPedido({ acao: 'editar_lista', mensagem: null, estado, operacao }, { silencioso: true })
  }

  const totalLinhas = cardLista?.linhas.length ?? estado.linhas.length
  const expressaoAtual: ExpressaoMavi = carregando ? 'pensando' : expressao

  return (
    <>
      <header className="flex shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 py-2 sm:px-5">
        <Image
          src={IMAGEM_EXPRESSAO[expressaoAtual]}
          alt=""
          width={420}
          height={420}
          className="h-14 w-14 shrink-0 object-contain sm:h-16 sm:w-16"
          priority
          unoptimized
        />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-extrabold leading-tight text-tinta-900 sm:text-xl">Mavi</h2>
          <p className="truncate text-sm text-slate-600">
            {carregando
              ? 'A Mavi está pensando…'
              : modo === 'manual'
                ? 'Modo manual'
                : 'Assistente de compras'}
          </p>
        </div>
        {aoFechar && (
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar a Mavi"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 text-xl font-bold text-tinta-900 hover:bg-slate-50"
          >
            ×
          </button>
        )}
      </header>

      <div className="grid min-h-0 min-w-0 flex-1 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section
          aria-label="Conversa com a Mavi"
          className={`${aba === 'conversa' ? 'flex' : 'hidden'} min-h-0 min-w-0 flex-col lg:flex`}
        >
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
            <div className="mx-auto flex max-w-2xl flex-col gap-3">
              {mensagens.map((mensagem) => (
                <div
                  key={mensagem.id}
                  className={
                    mensagem.autor === 'pessoa'
                      ? 'ml-auto max-w-[75%] rounded-3xl rounded-br-md bg-marca-500 px-4 py-3 text-[15px] font-medium leading-relaxed text-tinta-900 shadow-sm'
                      : 'mr-auto max-w-[75%] rounded-3xl rounded-bl-md border border-slate-200 bg-white px-4 py-3 text-[15px] leading-relaxed text-slate-800 shadow-sm'
                  }
                >
                  {mensagem.texto}
                </div>
              ))}

              {cardsExtras.map((card, indice) => (
                <CardExtra key={`${card.tipo}-${indice}`} card={card} aoEscolher={escolherOpcao} />
              ))}

              {carregando && (
                <p
                  role="status"
                  className="mr-auto rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-600"
                >
                  A Mavi está pensando…
                </p>
              )}
              <div ref={fimChatRef} />
            </div>
          </div>

          <div className="sticky bottom-0 z-10 shrink-0 border-t border-slate-200 bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:px-5">
            <div className="mx-auto max-w-2xl">
              <div
                className="mb-2 flex max-w-full gap-2 overflow-x-auto pb-1"
                aria-label="Sugestões para a Mavi"
              >
                {SUGESTOES.map((sugestao) => (
                  <button
                    key={sugestao}
                    type="button"
                    disabled={carregando}
                    onClick={() => void enviarMensagem(sugestao)}
                    className="min-h-[44px] shrink-0 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-medium text-tinta-900 hover:border-marca-500 hover:bg-marca-50 disabled:opacity-50"
                  >
                    {sugestao}
                  </button>
                ))}
              </div>
              <form onSubmit={aoEnviar} className="flex items-end gap-2">
                <label className="sr-only" htmlFor={campoId}>
                  Sua lista ou pergunta para a Mavi
                </label>
                <textarea
                  id={campoId}
                  ref={campoRef}
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  onKeyDown={aoTeclar}
                  rows={2}
                  maxLength={1000}
                  placeholder="Ex.: arroz 5kg, 2 leites, café 500g e fralda M"
                  className="min-h-[52px] min-w-0 flex-1 resize-none rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-base text-tinta-900 placeholder:text-slate-500 focus:border-marca-500 focus:outline-none focus:ring-4 focus:ring-marca-200"
                />
                <button
                  type="submit"
                  disabled={carregando || texto.trim().length === 0}
                  className="min-h-[52px] shrink-0 rounded-2xl bg-marca-500 px-5 py-3 text-base font-bold text-tinta-900 hover:bg-marca-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Enviar
                </button>
              </form>
            </div>
          </div>
        </section>

        <aside
          aria-label="Sua lista montada pela Mavi"
          className={`${aba === 'lista' ? 'flex' : 'hidden'} min-h-0 min-w-0 flex-col border-slate-200 bg-white lg:flex lg:border-l`}
        >
          <ListaDaMavi
            cardLista={cardLista}
            cardTotais={cardTotais}
            comparacaoVisivel={comparacaoVisivel}
            carregando={carregando}
            aoComparar={compararPrecos}
            aoEscolher={escolherOpcao}
            aoEditar={editar}
          />
        </aside>
      </div>

      <nav
        aria-label="Alternar entre conversa e lista"
        className="grid shrink-0 grid-cols-2 border-t border-slate-200 bg-white lg:hidden"
      >
        <button
          type="button"
          onClick={() => setAba('conversa')}
          aria-pressed={aba === 'conversa'}
          className={`min-h-[52px] px-3 py-2 text-sm font-bold ${aba === 'conversa' ? 'bg-marca-50 text-marca-900' : 'text-slate-600'}`}
        >
          Conversa
        </button>
        <button
          type="button"
          onClick={() => setAba('lista')}
          aria-pressed={aba === 'lista'}
          className={`min-h-[52px] px-3 py-2 text-sm font-bold ${aba === 'lista' ? 'bg-marca-50 text-marca-900' : 'text-slate-600'}`}
        >
          Minha lista{totalLinhas > 0 ? ` (${totalLinhas})` : ''}
        </button>
      </nav>
    </>
  )
}

function rotuloLimpo(rotulo: string): string {
  return rotulo.replace(/\s*\((mais barato de cada mercado|o mais barato[^)]*)\)\s*/i, ' ').trim()
}

function ListaDaMavi({
  cardLista,
  cardTotais,
  comparacaoVisivel,
  carregando,
  aoComparar,
  aoEscolher,
  aoEditar,
}: {
  cardLista: CardLista | null
  cardTotais: CardTotais | null
  comparacaoVisivel: boolean
  carregando: boolean
  aoComparar: () => void
  aoEscolher: (linhaId: string, produtoId: string) => void
  aoEditar: (operacao: OperacaoEditarLista) => void
}) {
  const linhas = cardLista?.linhas ?? []
  const temResolvido = linhas.some((linha) => linha.entraNoTotal)
  const pendentes = linhas.filter((l) => l.estado === 'ambiguo' || l.estado === 'nao_encontrado').length

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-100 px-3 py-2">
        <div>
          <h3 className="text-[15px] font-extrabold leading-tight text-tinta-900">Minha lista de compras</h3>
          <p className="mt-0.5 text-[11px] leading-tight text-slate-500">
            {linhas.length === 1 ? '1 item' : `${linhas.length} itens`}
          </p>
        </div>
        {linhas.length > 0 && (
          <button
            type="button"
            disabled={carregando}
            onClick={() => aoEditar({ tipo: 'limpar' })}
            className="min-h-[36px] shrink-0 rounded-lg px-2 text-sm font-semibold text-slate-600 hover:text-red-700 disabled:opacity-50"
          >
            Limpar
          </button>
        )}
      </div>

      <div data-testid="itens-da-lista-mavi" className="min-h-0 min-w-0 flex-1 overflow-y-auto px-3 pb-3">
        {linhas.length > 0 && (
          <p className="border-b border-slate-100 py-1.5 text-[11px] leading-snug text-slate-500">
            {comparacaoVisivel
              ? 'Comparação dos produtos desta lista nos mercados.'
              : 'Sem preço por enquanto: monte a lista e compare quando estiver pronta.'}
          </p>
        )}

        {linhas.length === 0 ? (
          <div className="mt-6 px-1 text-center">
            <Image
              src="/mavi/lista-vazia.svg"
              alt=""
              width={420}
              height={379}
              className="mx-auto h-28 w-28 object-contain"
              unoptimized
            />
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Sua lista de compras está vazia. Manda os produtos na conversa que a Mavi monta aqui, sem preço,
              para você conferir e corrigir. Depois é só tocar em Comparar preços.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col">
            {linhas.map((linha) => (
              <LinhaDaLista
                key={linha.linhaId}
                linha={linha}
                carregando={carregando}
                aoEscolher={aoEscolher}
                aoEditar={aoEditar}
              />
            ))}
          </ul>
        )}

        {linhas.length > 0 && (
          <button
            type="button"
            disabled={carregando || !temResolvido}
            onClick={aoComparar}
            className="mt-3 flex min-h-[46px] w-full items-center justify-center rounded-xl bg-marca-500 px-5 py-3 text-[15px] font-extrabold text-tinta-900 shadow-sm hover:bg-marca-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {comparacaoVisivel ? 'Comparar de novo' : 'Comparar preços nos mercados'}
          </button>
        )}
        {linhas.length > 0 && pendentes > 0 && !comparacaoVisivel && (
          <p className="mt-2 text-center text-xs text-slate-600">
            {pendentes} {pendentes === 1 ? 'item ainda precisa' : 'itens ainda precisam'} da sua escolha; a
            comparação entra como parcial até resolver.
          </p>
        )}

        {comparacaoVisivel &&
          cardTotais &&
          (cardTotais.completos.length > 0 || cardTotais.incompletos.length > 0) && (
            <section
              aria-label="Comparação de preços da lista"
              className="mt-4 border-t border-slate-200 pt-4"
            >
              <h4 className="text-sm font-extrabold uppercase tracking-wide text-slate-600">
                Menor preço de cada item
              </h4>
              <ul className="mt-3 flex flex-col gap-2">
                {linhas
                  .filter((linha) => linha.menorOferta || linha.ofertasPorKg.length > 0)
                  .map((linha) => (
                    <li key={linha.linhaId} className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-sm font-bold leading-snug text-tinta-900">
                        {rotuloLimpo(linha.rotulo)} ·{' '}
                        {rotuloQuantidade(linha.quantidadeCompra, linha.unidadeCompra)}
                      </p>
                      {linha.menorOferta && (
                        <>
                          <p className="mt-1 text-sm text-slate-700">
                            <strong className="text-tinta-900">
                              {formatarCentavos(linha.menorOferta.precoCentavos)}
                            </strong>{' '}
                            no {linha.menorOferta.mercadoNome}
                          </p>
                          <FonteDoPreco oferta={linha.menorOferta} />
                        </>
                      )}
                      {linha.ofertasPorKg.slice(0, 1).map((oferta) => (
                        <p key={oferta.mercadoId} className="mt-1 text-sm text-slate-700">
                          <strong className="text-tinta-900">
                            {formatarCentavos(oferta.subtotalCentavos)}
                          </strong>{' '}
                          no {oferta.mercadoNome} ({formatarCentavos(oferta.precoKgCentavos)}/kg)
                          <span className="block text-xs text-slate-600">
                            Fonte: {oferta.fonte} · coletado em {formatarDataColeta(oferta.coletadoEm)}
                          </span>
                        </p>
                      ))}
                    </li>
                  ))}
              </ul>

              <h4 className="mt-5 text-sm font-extrabold uppercase tracking-wide text-slate-600">
                Total da lista por mercado
              </h4>

              {cardTotais.divisao && (
                <div className="mt-3 rounded-2xl border border-marca-200 bg-marca-50 p-4">
                  <p className="text-sm font-bold text-marca-900">
                    Dividindo em dois mercados você economiza{' '}
                    {formatarCentavos(cardTotais.divisao.economiaCentavos)} (
                    {cardTotais.divisao.economiaPct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)
                  </p>
                  <ul className="mt-2 text-sm text-slate-700">
                    {cardTotais.divisao.compras.map((compra) => (
                      <li key={compra.mercadoId} className="flex justify-between gap-3 py-0.5">
                        <span>{compra.mercadoNome}</span>
                        <strong>{formatarCentavos(compra.totalCentavos)}</strong>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-slate-600">
                    Contra {formatarCentavos(cardTotais.divisao.mercadoUnicoTotalCentavos)} no{' '}
                    {cardTotais.divisao.mercadoUnicoNome}. Coleta mais antiga:{' '}
                    {formatarDataColeta(cardTotais.divisao.dataMaisAntiga)}.
                  </p>
                </div>
              )}

              {cardTotais.completos.length > 0 && (
                <ul className="mt-3 flex flex-col gap-2">
                  {cardTotais.completos.map((total, indice) => (
                    <li
                      key={total.mercadoId}
                      className={`rounded-2xl border p-3.5 ${indice === 0 ? 'border-marca-500 bg-marca-50' : 'border-slate-200 bg-white'}`}
                    >
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-bold text-tinta-900">
                          {indice === 0 ? 'Mais barato: ' : ''}
                          {total.mercadoNome}
                        </span>
                        <strong className="text-lg text-tinta-900">
                          {formatarCentavos(total.totalCentavos)}
                        </strong>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Lista completa · coleta mais antiga em {formatarDataColeta(total.dataMaisAntiga)}
                        {total.coletaAntiga ? ' (coleta antiga)' : ''}
                        {total.usaClube ? ' · com preço de clube' : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              {cardTotais.incompletos.length > 0 && (
                <>
                  <p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">
                    Falta item nestes mercados
                  </p>
                  <ul className="mt-2 flex flex-col gap-2">
                    {cardTotais.incompletos.map((total) => (
                      <li
                        key={total.mercadoId}
                        className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3.5"
                      >
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="font-semibold text-slate-700">{total.mercadoNome}</span>
                          <strong className="text-slate-700">{formatarCentavos(total.totalCentavos)}</strong>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {total.itensComPreco} de {total.totalItens} itens · faltando:{' '}
                          {total.faltantes.map((f) => f.rotulo).join(', ')} · coleta mais antiga em{' '}
                          {formatarDataColeta(total.dataMaisAntiga)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          )}
      </div>

      <div className="shrink-0 border-t border-slate-200 bg-white px-3 py-2">
        {linhas.length > 0 ? (
          <Link
            href="/lista"
            onClick={() => selecionarListaNoStore(ID_LISTA_MAVI)}
            className="flex h-11 w-full items-center justify-center rounded-[10px] bg-marca-700 px-4 text-center text-[15px] font-semibold text-white hover:bg-marca-800"
          >
            Montar a lista →
          </Link>
        ) : (
          <button
            type="button"
            disabled
            className="flex h-11 w-full items-center justify-center rounded-[10px] bg-marca-700 px-4 text-center text-[15px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Montar a lista →
          </button>
        )}
      </div>
    </div>
  )
}

function LinhaDaLista({
  linha,
  carregando,
  aoEscolher,
  aoEditar,
}: {
  linha: LinhaCard
  carregando: boolean
  aoEscolher: (linhaId: string, produtoId: string) => void
  aoEditar: (operacao: OperacaoEditarLista) => void
}) {
  const passo = linha.unidadeCompra === 'kg' || linha.unidadeCompra === 'l' ? 0.5 : 1
  const opcoes = linha.opcoes.filter((opcao) => opcao.produtoId !== linha.produtoId)
  const rotuloEstado =
    linha.estado === 'ambiguo'
      ? 'Qual você quer?'
      : linha.estado === 'nao_encontrado'
        ? 'Não achei esse'
        : linha.estado === 'por_kg'
          ? 'Por kg, fora do total de pacotes'
          : linha.estado === 'sem_preco'
            ? linha.motivoForaDoTotal
            : null
  const { nome, medida } = separarNomeMedida(rotuloLimpo(linha.rotulo))

  return (
    <li className="border-b border-slate-100 last:border-b-0">
      <div className="flex h-[39px] items-center gap-2">
        <div className="flex min-w-0 flex-1 items-baseline gap-1.5" title={rotuloLimpo(linha.rotulo)}>
          <span className="truncate text-sm font-semibold text-tinta-900">{nome}</span>
          {medida && <span className="shrink-0 text-xs text-slate-500">· {medida}</span>}
        </div>
        <div
          className="inline-flex h-[26px] shrink-0 items-center rounded-full border border-slate-200"
          aria-label="Quantidade"
        >
          <button
            type="button"
            disabled={carregando}
            onClick={() =>
              linha.quantidadeCompra - passo <= 0
                ? aoEditar({ tipo: 'remover', linhaId: linha.linhaId })
                : aoEditar({
                    tipo: 'mudar_quantidade',
                    linhaId: linha.linhaId,
                    quantidade: linha.quantidadeCompra - passo,
                  })
            }
            aria-label={`Diminuir quantidade de ${linha.rotulo}`}
            className="flex h-[26px] w-[24px] items-center justify-center rounded-l-full text-base font-bold text-tinta-900 hover:bg-slate-50 disabled:opacity-50"
          >
            −
          </button>
          <span className="min-w-[52px] text-center text-xs font-bold text-tinta-900">
            {rotuloQuantidade(linha.quantidadeCompra, linha.unidadeCompra)}
          </span>
          <button
            type="button"
            disabled={carregando}
            onClick={() =>
              aoEditar({
                tipo: 'mudar_quantidade',
                linhaId: linha.linhaId,
                quantidade: linha.quantidadeCompra + passo,
              })
            }
            aria-label={`Aumentar quantidade de ${linha.rotulo}`}
            className="flex h-[26px] w-[24px] items-center justify-center rounded-r-full text-base font-bold text-tinta-900 hover:bg-slate-50 disabled:opacity-50"
          >
            +
          </button>
        </div>
        <button
          type="button"
          disabled={carregando}
          onClick={() => aoEditar({ tipo: 'remover', linhaId: linha.linhaId })}
          aria-label={`Remover ${linha.rotulo} da lista`}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 6h18" />
            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6" />
            <path d="M14 11v6" />
          </svg>
        </button>
      </div>

      {(rotuloEstado || opcoes.length > 0) && (
        <div className="pb-2 pl-0.5 pr-1">
          {rotuloEstado && (
            <p className="text-[11px] font-semibold leading-snug text-marca-700">{rotuloEstado}</p>
          )}
          {opcoes.length > 0 && (
            <div className="mt-1.5 flex flex-col gap-1.5">
              {opcoes.map((opcao) => (
                <button
                  key={opcao.produtoId}
                  type="button"
                  disabled={carregando}
                  onClick={() => aoEscolher(linha.linhaId, opcao.produtoId)}
                  className="min-h-[38px] rounded-lg border border-marca-200 bg-marca-50 px-2.5 py-1.5 text-left hover:border-marca-500 disabled:opacity-50"
                >
                  <span className="block text-[13px] font-semibold leading-snug text-tinta-900">
                    {opcao.rotulo}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </li>
  )
}

function FonteDoPreco({ oferta }: { oferta: OfertaCard }) {
  return (
    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
      Fonte: {oferta.fonte} · coletado em {formatarDataColeta(oferta.coletadoEm)}
      {oferta.coletaAntiga ? ' (coleta antiga)' : ''}
      {oferta.precoClubeCentavos !== null && (
        <>
          {' '}
          · clube {oferta.clubeNome ?? ''}: {formatarCentavos(oferta.precoClubeCentavos)} (fora do total
          padrão)
        </>
      )}
      {oferta.fonteUrl && (
        <>
          {' '}
          ·{' '}
          <a
            href={oferta.fonteUrl}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-marca-700 underline"
          >
            ver na loja
          </a>
        </>
      )}
    </p>
  )
}

function CardExtra({
  card,
  aoEscolher,
}: {
  card: CardMavi
  aoEscolher: (linhaId: string, produtoId: string) => void
}) {
  if (card.tipo === 'opcoes_item') {
    return (
      <div className="mr-auto w-full max-w-[92%] rounded-3xl rounded-bl-md border border-marca-200 bg-marca-50 p-4 shadow-sm">
        <p className="text-sm font-extrabold text-tinta-900">Qual você quer?</p>
        <div className="mt-2 flex flex-col gap-2">
          {card.opcoes.map((opcao) => (
            <button
              key={opcao.produtoId}
              type="button"
              onClick={() => aoEscolher(card.linhaId, opcao.produtoId)}
              className="min-h-[52px] rounded-xl border border-marca-200 bg-white px-3.5 py-2.5 text-left hover:border-marca-500"
            >
              <span className="block text-sm font-bold leading-snug text-tinta-900">{opcao.rotulo}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (card.tipo === 'produto') {
    return (
      <div className="mr-auto w-full max-w-[92%] rounded-3xl rounded-bl-md border border-slate-200 bg-white p-4 shadow-sm">
        <p className="font-extrabold leading-snug text-tinta-900">{card.produto.nome}</p>
        <ul className="mt-3 flex flex-col gap-2">
          {card.ofertas.map((oferta) => (
            <li
              key={`${oferta.mercadoId}-${oferta.produtoId}`}
              className="rounded-xl bg-slate-50 px-3 py-2.5"
            >
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold text-slate-700">{oferta.mercadoNome}</span>
                <strong className="text-tinta-900">{formatarCentavos(oferta.precoCentavos)}</strong>
              </div>
              <FonteDoPreco oferta={oferta} />
            </li>
          ))}
        </ul>
      </div>
    )
  }

  if (card.tipo === 'maiores_diferencas') {
    return (
      <div className="mr-auto w-full max-w-[92%] rounded-3xl rounded-bl-md border border-slate-200 bg-white p-4 shadow-sm">
        <p className="font-extrabold text-tinta-900">Maiores diferenças de hoje</p>
        <ul className="mt-3 flex flex-col gap-3">
          {card.itens.map((item) => (
            <li key={item.produtoId} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
              <p className="text-sm font-bold leading-snug text-tinta-900">{item.nome}</p>
              <p className="mt-1 text-sm text-slate-700">
                {formatarCentavos(item.menor.precoCentavos)} no {item.menor.mercadoNome} ×{' '}
                {formatarCentavos(item.maior.precoCentavos)} no {item.maior.mercadoNome}
              </p>
              <p className="text-sm font-extrabold text-marca-700">
                Diferença de {formatarCentavos(item.diferencaCentavos)}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Coletas em {formatarDataColeta(item.menor.coletadoEm)} e{' '}
                {formatarDataColeta(item.maior.coletadoEm)} · fontes: {item.menor.fonte} e {item.maior.fonte}
              </p>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  if (card.tipo === 'faq') {
    return (
      <div className="mr-auto w-full max-w-[92%] rounded-3xl rounded-bl-md border border-slate-200 bg-white p-4 shadow-sm">
        <p className="text-[15px] leading-relaxed text-slate-800">{card.texto}</p>
        {card.links.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {card.links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex min-h-[44px] items-center rounded-full border border-marca-200 bg-marca-50 px-3.5 py-2 text-sm font-bold text-marca-900"
              >
                {link.rotulo}
              </Link>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (card.tipo === 'modo_manual') {
    return (
      <div className="mr-auto w-full max-w-[92%] rounded-3xl rounded-bl-md border border-amber-200 bg-amber-50 p-4 shadow-sm">
        <p className="font-extrabold text-tinta-900">Modo manual</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">
          A conversa está descansando, mas nada se perdeu: sua lista continua guardada e a busca do Mercavel
          funciona normalmente.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href="/busca"
            className="inline-flex min-h-[44px] items-center rounded-full bg-marca-500 px-4 py-2 text-sm font-bold text-tinta-900"
          >
            Buscar produto
          </Link>
          <Link
            href="/lista"
            className="inline-flex min-h-[44px] items-center rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-tinta-900"
          >
            Montar na mão
          </Link>
        </div>
      </div>
    )
  }

  return null
}
