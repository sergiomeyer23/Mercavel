'use client'

import { useState } from 'react'
import ComDados from '../components/ComDados'
import ListaGenerica from '../components/gondola/ListaGenerica'
import { useSearchParams } from '../navegacao'
import Lista from './Lista'

// Hub da rota /lista:
// - Aba padrão "Minha lista no mercado": 100% local-first e offline (não baixa prices.json/products.json).
// - Aba "Comparar nos mercados": carrega a base sob demanda via <ComDados> e preserva toda a lista comparativa.
export default function ListaHub() {
  const [params, setParams] = useSearchParams()
  const modoInicial = params.get('modo') === 'comparar' ? 'comparar' : 'mercado'
  const [modo, setModo] = useState<'mercado' | 'comparar'>(modoInicial)

  function trocarModo(novo: 'mercado' | 'comparar') {
    setModo(novo)
    if (novo === 'comparar') setParams({ modo: 'comparar' }, { replace: true })
    else setParams({}, { replace: true })
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-tinta-900 sm:text-2xl">Lista de compras</h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Use sua lista livre no corredor para conferir Gôndola × Caixa, ou compare a cesta nos mercados de Cascavel.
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
          Comparar nos mercados
        </button>
      </div>

      {modo === 'mercado' ? (
        <ListaGenerica />
      ) : (
        <ComDados>
          <Lista ocultarCabecalho />
        </ComDados>
      )}
    </div>
  )
}
