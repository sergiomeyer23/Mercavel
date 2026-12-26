'use client'

import { useState } from 'react'
import ComDados from '../components/ComDados'
import ListaGenerica from '../components/gondola/ListaGenerica'
import { useCesta } from '../context/BasketContext'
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
export default function ListaHub() {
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
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-tinta-900 sm:text-2xl">Lista de compras</h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Use sua lista no mercado para conferir Gôndola × Caixa, ou compare seus itens nos supermercados de Cascavel.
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
        <ListaGenerica onAbrirComparador={() => trocarModo('comparar')} />
      ) : (
        <ComDados>
          <Cesta embutida />
        </ComDados>
      )}
    </div>
  )
}
