'use client'

import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { registrarEvento } from '../../eventos'
import { useNavigate } from '../../navegacao'
import { precarregarIndiceBusca } from '../../prefetch-busca'
import { caminhoDaBusca } from '../../utils'
import { IconeLupa } from './Icones'

const ATALHOS_PADRAO = [
  { rotulo: 'arroz 5kg', termo: 'arroz 5kg' },
  { rotulo: 'leite', termo: 'leite' },
  { rotulo: 'café', termo: 'café' },
  { rotulo: 'fralda', termo: 'fralda' },
  { rotulo: 'carne moída', termo: 'carne moída' },
]

// Busca principal da home: envia direto para /busca?q=... sem baixar o índice na abertura.
// O índice compacto só é pré-carregado quando a pessoa foca manualmente, toca ou digita no campo.
// Foco automático apenas em desktop (ponteiro fino) para não abrir teclado no celular ao carregar.
export default function BuscaDoPortal({
  atalhos,
}: {
  gasolina?: { preco: number; coleta: string } | null
  atalhos?: { rotulo: string; termo: string }[]
  exemplo?: string
}) {
  const navigate = useNavigate()
  const campo = useRef<HTMLInputElement>(null)
  const focoAutomatico = useRef(false)
  const [busca, setBusca] = useState('')
  const chips = atalhos ?? ATALHOS_PADRAO

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.scrollY === 0 &&
      window.matchMedia?.('(pointer: fine) and (min-width: 1024px)').matches
    ) {
      focoAutomatico.current = true
      campo.current?.focus({ preventScroll: true })
      focoAutomatico.current = false
    }
  }, [])

  function aoFocarManual() {
    if (!focoAutomatico.current) precarregarIndiceBusca()
  }

  function procurar(e: FormEvent) {
    e.preventDefault()
    const termo = busca.trim()
    if (!termo) return campo.current?.focus()
    precarregarIndiceBusca()
    registrarEvento('busca_feita', { termo })
    navigate(caminhoDaBusca(termo))
  }

  function escolherAtalho(termo: string) {
    precarregarIndiceBusca()
    registrarEvento('atalho_tocado', { termo })
    navigate(caminhoDaBusca(termo))
  }

  return (
    <div>
      <form
        onSubmit={procurar}
        role="search"
        className="flex w-full max-w-2xl items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-white p-1.5 shadow-sm transition-colors focus-within:border-marca-500 focus-within:ring-4 focus-within:ring-marca-200"
      >
        <IconeLupa className="ml-2.5 h-5 w-5 shrink-0 text-slate-500" />
        <input
          ref={campo}
          type="search"
          enterKeyHint="search"
          value={busca}
          onFocus={aoFocarManual}
          onPointerDown={precarregarIndiceBusca}
          onChange={(e) => {
            precarregarIndiceBusca()
            setBusca(e.target.value)
          }}
          aria-label="Buscar produto nos mercados de Cascavel"
          placeholder="Busque um produto: arroz 5kg, leite, fralda..."
          className="min-h-[48px] min-w-0 flex-1 bg-transparent px-2 py-2.5 text-base text-tinta-900 placeholder:text-slate-500 focus:outline-none"
        />
        <button
          type="submit"
          className="min-h-[48px] shrink-0 rounded-xl bg-marca-500 px-4 py-2.5 text-sm font-bold text-tinta-900 hover:bg-marca-400 sm:px-6 sm:text-base"
        >
          Comparar
        </button>
      </form>

      {chips.length > 0 && (
        <ul className="mt-3 flex max-w-2xl flex-wrap gap-2" aria-label="Atalhos de busca">
          {chips.map((c) => (
            <li key={c.termo}>
              <button
                type="button"
                onClick={() => escolherAtalho(c.termo)}
                className="min-h-[44px] rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-tinta-900 hover:border-marca-500 hover:bg-marca-50"
              >
                {c.rotulo}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
