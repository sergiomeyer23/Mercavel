'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { resumirLista } from '../../../gondola/lista-mobile-regras'
import {
  esquecerRetratoDaLista,
  guardarRetratoDaLista,
  lerRetratoDaLista,
} from '../../../gondola/retrato-da-lista'
import { formatarListaParaCompartilhar, montarUrlWhatsappLista } from '../../../gondola/setores'
import {
  assinarEstadoGondola,
  criarListaNoStore,
  excluirListaNoStore,
  obterEstadoCliente,
  obterEstadoServidor,
  selecionarListaNoStore,
} from '../../../gondola/store'
import { useBackupLista } from '../../../gondola/use-backup-lista'
import { useFilaDeCompras } from '../../../gondola/use-fila-de-compras'
import { usePrecosDaLista } from '../../../gondola/use-precos-da-lista'
import ListaGenerica from '../ListaGenerica'
import PreviaImportacaoBackup from '../PreviaImportacaoBackup'
import { AvisoDaLista } from './AvisoDaLista'
import { BarraDeAdicionar } from './BarraDeAdicionar'
import { ConteudoDaLista } from './ConteudoDaLista'
import { FolhasDaLista } from './FolhasDaLista'
import type { NomeDaFolha } from './FolhasDaLista'
import { RodapeDaLista } from './RodapeDaLista'
import { CabecalhoDaLista, TituloDaLista } from './TopoDaLista'
import { useAcoesDaLista } from './use-acoes-da-lista'
import { useDigitando } from './use-digitando'

interface PropsDaListaMobile {
  online: boolean | null
  aoComparar: () => void
}

/** /lista abaixo de 768px: a lista é a tela. Mesmo store, mesmas regras e mesmas funções do desktop. */
export default function ListaMobile({ online, aoComparar }: PropsDaListaMobile) {
  const { listas, listaAtivaId, itens, historico } = useSyncExternalStore(
    assinarEstadoGondola,
    obterEstadoCliente,
    obterEstadoServidor,
  )
  const lista = listas.find((l) => l.id === listaAtivaId) ?? listas[0]
  const [retrato] = useState(() => lerRetratoDaLista(listaAtivaId))
  const [visao, setVisao] = useState<'lista' | 'caixa' | 'historico'>('lista')
  const [folha, setFolha] = useState<NomeDaFolha | null>(null)
  const [apenasPendentes, setApenasPendentes] = useState(false)
  const [ordemDeAdicao, setOrdemDeAdicao] = useState(false)
  const [adicionando, setAdicionando] = useState(false)
  const { digitando, aoFocar, aoDesfocar } = useDigitando()
  const campoRef = useRef<HTMLInputElement>(null)
  const gatilhoRef = useRef<HTMLElement | null>(null)
  const backup = useBackupLista(lista)
  useFilaDeCompras()

  const guardarRetrato = useCallback(
    (itemAbertoId: string | null) =>
      guardarRetratoDaLista({ listaId: listaAtivaId, itemAbertoId, rolagemY: window.scrollY }),
    [listaAtivaId],
  )
  const acoes = useAcoesDaLista({
    nomeLista: lista.nome,
    apenasPendentes,
    itemInicial: retrato?.itemAbertoId ?? null,
    aoSairParaComparar: guardarRetrato,
  })
  const { itemAbertoId, saindo, avisar, fecharItem } = acoes
  const { precoDe, estimador } = usePrecosDaLista(itens, online, adicionando)
  const resumo = resumirLista(itens, precoDe)
  const textoDaLista = formatarListaParaCompartilhar(lista.nome, itens, apenasPendentes)

  useLayoutEffect(() => {
    if (!retrato) return
    window.scrollTo({ top: retrato.rolagemY, behavior: 'instant' })
    esquecerRetratoDaLista()
  }, [retrato])

  useEffect(() => {
    if (!itemAbertoId) return
    function tecla(e: KeyboardEvent) {
      // Com folha ou Mavi por cima, o Esc é dela; as duas travam a rolagem do corpo enquanto abertas.
      if (e.key === 'Escape' && document.body.style.overflow !== 'hidden') fecharItem()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [itemAbertoId, fecharItem])

  const abrirFolha = useCallback((nome: NomeDaFolha) => {
    setFolha((atual) => {
      if (!atual) gatilhoRef.current = document.activeElement as HTMLElement | null
      return nome
    })
  }, [])
  const fecharFolha = useCallback(() => {
    setFolha(null)
    gatilhoRef.current?.focus({ preventScroll: true })
  }, [])

  async function copiar() {
    fecharFolha()
    try {
      await navigator.clipboard.writeText(textoDaLista)
      avisar(`Lista "${lista.nome}" copiada (organizada por categoria).`)
    } catch {
      avisar('Não deu para copiar neste navegador. Use o WhatsApp em Compartilhar lista.')
    }
  }

  function abrirVisao(nova: 'caixa' | 'historico') {
    setFolha(null)
    setVisao(nova)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function trocarPara(listaId: string) {
    selecionarListaNoStore(listaId)
    acoes.linhaFechada()
    fecharFolha()
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  function criarLista(nome: string): boolean {
    if (!criarListaNoStore(nome)) return false
    setApenasPendentes(false)
    acoes.linhaFechada()
    fecharFolha()
    return true
  }

  function excluir() {
    const { nome } = lista
    excluirListaNoStore(lista.id)
    acoes.linhaFechada()
    fecharFolha()
    avisar(`Lista "${nome}" excluída`)
  }

  function voltarParaLista(aviso: string | null) {
    setVisao('lista')
    setApenasPendentes(false)
    if (aviso) avisar(aviso)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  if (visao !== 'lista') {
    return (
      <div data-lista-mobile="" className="bg-[#f5f8f7] px-4 pt-4">
        <ListaGenerica visaoInicial={visao} aoVoltarParaLista={voltarParaLista} />
      </div>
    )
  }

  const visiveis = apenasPendentes ? itens.filter((i) => !i.pego || saindo.has(i.id)) : itens

  return (
    <div
      data-lista-mobile=""
      onFocus={aoFocar}
      onBlur={aoDesfocar}
      className="min-h-[100dvh] bg-white pb-[calc(11rem+env(safe-area-inset-bottom))] text-mavi-texto"
    >
      <CabecalhoDaLista
        aoCompartilhar={() => abrirFolha('compartilhar')}
        aoAbrirAcoes={() => abrirFolha('acoes')}
      />
      <TituloDaLista nome={lista.nome} resumo={resumo} aoTrocarLista={() => abrirFolha('trocar')} />
      <BarraDeAdicionar
        campoRef={campoRef}
        resumo={resumo}
        sugerir={estimador?.sugerir ?? null}
        aoFocar={() => setAdicionando(true)}
        aoAdicionar={acoes.adicionar}
      />
      <div className="px-4 empty:hidden">
        <PreviaImportacaoBackup aoImportar={voltarParaLista} />
      </div>
      <ConteudoDaLista
        itens={visiveis}
        totalDaLista={itens.length}
        offline={online === false}
        apenasPendentes={apenasPendentes}
        ordemDeAdicao={ordemDeAdicao}
        itemAbertoId={itemAbertoId}
        destacadoId={acoes.destacadoId}
        precoDe={precoDe}
        acoes={acoes.linha}
        aoDesligarFiltro={() => setApenasPendentes(false)}
      />
      {acoes.aviso && <AvisoDaLista aviso={acoes.aviso} semRodape={digitando} aoSumir={acoes.sumirAviso} />}
      <RodapeDaLista
        resumo={resumo}
        offline={online === false}
        recolhido={digitando}
        aoComparar={() => {
          guardarRetrato(itemAbertoId)
          aoComparar()
        }}
        aoFecharCompra={() => abrirVisao('caixa')}
      />
      {folha && (
        <FolhasDaLista
          aberta={folha}
          listas={listas}
          lista={lista}
          totalHistorico={historico.length}
          apenasPendentes={apenasPendentes}
          ordemDeAdicao={ordemDeAdicao}
          backup={backup}
          urlWhatsapp={montarUrlWhatsappLista(textoDaLista)}
          aoFechar={fecharFolha}
          aoAbrir={abrirFolha}
          aoAlternarPendentes={() => setApenasPendentes((ligado) => !ligado)}
          aoAlternarOrdem={() => setOrdemDeAdicao((ligada) => !ligada)}
          aoAbrirHistorico={() => abrirVisao('historico')}
          aoFecharCompra={() => abrirVisao('caixa')}
          aoCopiar={() => void copiar()}
          aoExcluir={excluir}
          aoSelecionarLista={trocarPara}
          aoCriarLista={criarLista}
        />
      )}
    </div>
  )
}
