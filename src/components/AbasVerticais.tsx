'use client'

import type { ReactNode } from 'react'
import { Link } from '../navegacao'
import BrandSymbol from './brand/BrandSymbol'
import { BOMBAVEL, MEDIVEL, MERCAVEL } from '../verticais'
import type { TokensDaVertical } from '../verticais'

export type Aba = 'mercavel' | 'bombavel' | 'medivel'

const ABAS: { id: Aba; texto: string; ativa: string }[] = [
  { id: 'mercavel', texto: 'Supermercados', ativa: MERCAVEL.botao },
  { id: 'bombavel', texto: 'Combustíveis', ativa: BOMBAVEL.botao },
  { id: 'medivel', texto: 'Remédios', ativa: MEDIVEL.botao },
]

/** Escolhe qual vertical aparece na tela: uma de cada vez (a tela abre em Supermercados). */
export function AbasVerticais({ aba, aoEscolher }: { aba: Aba; aoEscolher: (a: Aba) => void }) {
  return (
    <div role="group" aria-label="escolher o que mostrar" className="flex flex-wrap gap-2">
      {ABAS.map((a) => (
        <button
          key={a.id}
          type="button"
          aria-pressed={aba === a.id}
          onClick={() => aoEscolher(a.id)}
          className={
            'rounded-full px-4 py-1.5 text-sm font-semibold transition ' +
            (aba === a.id ? a.ativa : 'border border-gray-300 bg-white text-gray-600 hover:bg-gray-100')
          }
        >
          {a.texto}
        </button>
      ))}
    </div>
  )
}

/** Bloco de uma vertical (título com a cor dela e o atalho para a página própria). */
export function SecaoVertical({
  vertical,
  titulo,
  texto,
  children,
}: {
  vertical: TokensDaVertical
  titulo: string
  texto?: string
  children: ReactNode
}) {
  return (
    <section aria-label={titulo} className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-xs font-bold ${vertical.selo}`}>
          <BrandSymbol brand={vertical.id} size={14} mono />
          {vertical.nome}
        </span>
        <h2 className="text-base font-bold text-gray-900">{titulo}</h2>
        <Link to={vertical.rota} className={`ml-auto text-sm font-semibold hover:underline ${vertical.titulo}`}>
          abrir o {vertical.nome} →
        </Link>
      </div>
      {texto && <p className="text-sm text-gray-500">{texto}</p>}
      {children}
    </section>
  )
}
