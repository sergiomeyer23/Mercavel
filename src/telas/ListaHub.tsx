'use client'

import { useState, useSyncExternalStore } from 'react'
import ComDados from '../components/ComDados'
import ListaGenerica from '../components/gondola/ListaGenerica'
import ListaMobile from '../components/gondola/mobile/ListaMobile'
import PonteComparar from '../components/gondola/PonteComparar'
import { IconeVoltar } from '../components/portal/Icones'
import { useCesta } from '../context/BasketContext'
import { colecaoDeVersaoFutura } from '../gondola/armazenamento'
import { useListaOffline, useListaOnline } from '../gondola/lista-offline'
import { assinarEstadoGondola } from '../gondola/store'
import { useCelular } from '../gondola/use-celular'
import {
  abaInicialDaLista,
  parametroListaCompartilhada,
  rotuloAbaComparar,
  type AbaDaLista,
} from '../lista-unificada'
import { useSearchParams } from '../navegacao'
import Cesta from './Cesta'

// Hub unificado da rota /lista:
// - Aba padrão "Minha lista no mercado": 100% local-first e offline (não baixa prices.json/products.json).
// - Aba "Comparar nos mercados": carrega a base sob demanda via <ComDados> e concentra toda a
//   comparação entre mercados (totais, divisão ótima, compartilhamento e adição do catálogo).
export default function ListaHub({ offlineAtivo }: { offlineAtivo: boolean }) {
  const offlinePronto = useListaOffline(offlineAtivo)
  const online = useListaOnline()
  const celular = useCelular()
  const listaMaisNova = useSyncExternalStore(assinarEstadoGondola, colecaoDeVersaoFutura, () => false)
  const [params] = useSearchParams()
  const { qtdItens } = useCesta()

  const chaveUrl = params.toString()
  const abaDaUrl = abaInicialDaLista(params)
  const [escolhaManual, setEscolhaManual] = useState<{ chave: string; aba: AbaDaLista } | null>(null)

  const modo: AbaDaLista =
    escolhaManual && escolhaManual.chave === chaveUrl ? escolhaManual.aba : abaDaUrl

  function trocarModo(novo: AbaDaLista) {
    setEscolhaManual({ chave: chaveUrl, aba: novo })
    if (typeof window !== 'undefined') {
      const proximaUrl = novo === 'comparar' ? '/lista?aba=comparar' : '/lista'
      window.history.replaceState(null, '', proximaUrl)
      if (celular && novo === 'comparar') window.scrollTo({ top: 0, behavior: 'instant' })
    }
  }

  const avisoOfflinePronto = offlinePronto
    ? 'Arquivos para abrir a lista offline estão guardados agora neste navegador.'
    : null
  const avisoVersaoNova = (
    <p role="status" className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
      Sua lista foi salva por uma versão mais nova. Abra a página com internet para atualizar o Mercavel.
    </p>
  )
  const comparacao =
    online === false ? (
      <div role="status" className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
        <p>Conecte-se à internet para comparar os preços. Você ainda pode usar sua lista no mercado.</p>
        <button type="button" className="mt-2 min-h-[44px] font-bold underline" onClick={() => trocarModo('mercado')}>
          Voltar para minha lista
        </button>
      </div>
    ) : (
      online && (
        <ComDados>
          <PonteComparar listaRecebida={parametroListaCompartilhada(params) !== null} />
          <Cesta embutida />
        </ComDados>
      )
    )

  if (celular) {
    return (
      <div data-lista-hub>
        <p aria-live="polite" className="sr-only">
          {avisoOfflinePronto}
        </p>
        {modo === 'comparar' ? (
          <>
            <div className="flex h-14 items-center gap-1 border-b border-mavi-borda bg-white pl-1.5 pr-4">
              <button
                type="button"
                aria-label="Voltar para minha lista"
                onClick={() => trocarModo('mercado')}
                className="flex h-11 w-11 items-center justify-center rounded-full text-mavi-texto"
              >
                <IconeVoltar className="h-6 w-6" />
              </button>
              <h1 className="text-lg font-bold text-mavi-texto">Comparar nos mercados</h1>
            </div>
            <div className="space-y-5 bg-[#f5f8f7] px-4 pb-24 pt-4">{comparacao}</div>
          </>
        ) : listaMaisNova ? (
          <div className="p-4">{avisoVersaoNova}</div>
        ) : (
          <ListaMobile online={online} aoComparar={() => trocarModo('comparar')} />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5" data-lista-hub>
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-tinta-900 sm:text-2xl">Lista de compras</h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Use no corredor, mesmo sem internet. Ou compare os itens nos mercados de Cascavel.
        </p>
        <p aria-live="polite" className="text-sm text-slate-600">
          {avisoOfflinePronto}
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Modo da lista de compras"
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm sm:inline-grid sm:w-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={modo === 'mercado'}
          onClick={() => trocarModo('mercado')}
          className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-bold transition ${
            modo === 'mercado'
              ? 'bg-marca-500 text-tinta-900 shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-tinta-900'
          }`}
        >
          Minha lista no mercado
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={modo === 'comparar'}
          onClick={() => trocarModo('comparar')}
          className={`min-h-[44px] rounded-xl px-4 py-2 text-sm font-bold transition ${
            modo === 'comparar'
              ? 'bg-marca-500 text-tinta-900 shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-tinta-900'
          }`}
        >
          {rotuloAbaComparar(qtdItens)}
        </button>
      </div>

      {modo === 'mercado' ? (
        listaMaisNova ? avisoVersaoNova : <ListaGenerica onAbrirComparador={() => trocarModo('comparar')} />
      ) : (
        comparacao
      )}
    </div>
  )
}
