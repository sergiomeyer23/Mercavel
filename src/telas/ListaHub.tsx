'use client'

import { useState, useSyncExternalStore } from 'react'
import ComDados from '../components/ComDados'
import ListaGenerica from '../components/gondola/ListaGenerica'
import { useCesta } from '../context/BasketContext'
import { colecaoDeVersaoFutura } from '../gondola/armazenamento'
import { useListaOffline, useListaOnline } from '../gondola/lista-offline'
import { assinarEstadoGondola } from '../gondola/store'
import {
  abaInicialDaLista,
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
    }
  }

  return (
    <div className="space-y-5" data-lista-hub>
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-tinta-900 sm:text-2xl">Lista de compras</h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Use sua lista no mercado para conferir Gôndola × Caixa, ou compare seus itens nos supermercados de Cascavel.
        </p>
        <p aria-live="polite" className="text-sm text-slate-600">
          {offlinePronto ? 'Arquivos para abrir a lista offline estão guardados agora neste navegador.' : null}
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
        listaMaisNova ? (
          <p role="status" className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
            Sua lista foi salva por uma versão mais nova. Abra a página com internet para atualizar o Mercavel.
          </p>
        ) : <ListaGenerica onAbrirComparador={() => trocarModo('comparar')} />
      ) : online === false ? (
        <div role="status" className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          <p>Conecte-se à internet para comparar os preços. Você ainda pode usar sua lista no mercado.</p>
          <button type="button" className="mt-2 min-h-[44px] font-bold underline" onClick={() => trocarModo('mercado')}>
            Voltar para minha lista
          </button>
        </div>
      ) : online && (
        <ComDados>
          <Cesta embutida />
        </ComDados>
      )}
    </div>
  )
}
