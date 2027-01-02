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
        className="flex w-full max-w-2xl h-[60px] md:h-16 items-center gap-1 rounded-[18px] border-2 border-mavi-borda bg-white p-1 shadow-sm transition-colors focus-within:border-mavi-primario focus-within:ring-4 focus-within:ring-mavi-claro"
      >
        <IconeLupa className="ml-3 max-[380px]:ml-2 h-5 w-5 shrink-0 text-mavi-apoio" />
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
          placeholder="Busque um produto"
          className="h-[52px] min-w-0 flex-1 bg-transparent px-2 max-[380px]:px-1 text-base text-mavi-texto placeholder:text-mavi-apoio focus:outline-none"
        />
        <button
          type="submit"
          className="h-12 shrink-0 rounded-[14px] bg-mavi-escuro px-4 max-[380px]:px-3 text-base font-semibold text-white hover:brightness-95 sm:px-6 md:h-[52px] md:bg-mavi-primario"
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
                className="h-11 whitespace-nowrap rounded-full border border-mavi-borda bg-white px-3.5 text-base font-medium text-mavi-texto hover:border-mavi-primario hover:bg-mavi-suave"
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
