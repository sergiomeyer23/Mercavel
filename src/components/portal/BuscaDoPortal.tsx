'use client'

import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from '../../navegacao'
import { brl, caminhoDaBusca } from '../../utils'
import { IconeLupa } from './Icones'

// busca principal da home: procura nas três verticais (a tela /busca separa o resultado de cada uma).
// Os chips só preenchem o campo e deixam o foco nele: quem quiser ajusta o termo e aperta Enter.
export default function BuscaDoPortal({ gasolina, atalhos, exemplo = 'arroz' }: { gasolina: { preco: number; coleta: string } | null; atalhos?: { rotulo: string; termo: string }[]; exemplo?: string }) {
  const navigate = useNavigate()
  const campo = useRef<HTMLInputElement>(null)
  const [busca, setBusca] = useState('')

  const chips = atalhos ?? [
    { rotulo: gasolina ? `Gasolina ${brl(gasolina.preco)} em ${gasolina.coleta}` : 'Gasolina', termo: 'gasolina' },
    { rotulo: 'Arroz 5kg', termo: 'arroz 5kg' },
    { rotulo: 'Dipirona', termo: 'dipirona' },
    { rotulo: 'Leite integral', termo: 'leite integral' },
    { rotulo: 'Alcatra', termo: 'alcatra' },
  ]

  function procurar(e: FormEvent) {
    e.preventDefault()
    if (!busca.trim()) return campo.current?.focus()
    navigate(caminhoDaBusca(busca))
  }

  return (
    <div>
      <form onSubmit={procurar} role="search" className="flex max-w-xl items-center gap-1.5 rounded-xl bg-white p-1.5 shadow-xl focus-within:ring-4 focus-within:ring-emerald-300">
        <IconeLupa className="ml-2.5 h-5 w-5 shrink-0 text-slate-500" />
        <input
          ref={campo}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar produto, remédio ou combustível"
          placeholder={`Ex. ${exemplo}`}
          className="min-w-0 flex-1 bg-transparent px-2 py-2.5 text-base text-slate-900 placeholder:text-slate-500 focus:outline-none"
        />
        <button type="submit" className="rounded-lg bg-emerald-500 px-3 py-3 sm:px-5 text-sm font-semibold text-[#04231a] hover:bg-emerald-400">
          Buscar <span aria-hidden="true">→</span>
        </button>
      </form>
      <ul className="mt-3 flex max-w-xl flex-wrap gap-2" aria-label="Buscas rápidas">
        {chips.map((c) => (
          <li key={c.termo}>
            <button
              type="button"
              onClick={() => {
                setBusca(c.termo)
                campo.current?.focus()
              }}
              className="rounded-full border border-white/15 bg-[#0b1114]/60 px-3 py-2 text-sm text-slate-100 backdrop-blur-sm hover:bg-[#0b1114]/80"
            >
              {c.rotulo}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
