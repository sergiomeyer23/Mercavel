'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from '../../navegacao'
import { precarregarIndiceBusca } from '../../prefetch-busca'
import { caminhoDaBusca } from '../../utils'
import { IconeLupa } from '../portal/Icones'

interface PropsCampoBusca {
  /** No menu aberto: lupa dentro do campo e nenhum botão ao lado (Figura 4). */
  noMenu?: boolean
  aoBuscar?: () => void
}

/** "buscar em tudo...": a mesma busca global no cabeçalho e no menu. */
export function CampoBusca({ noMenu = false, aoBuscar }: PropsCampoBusca) {
  const [texto, setTexto] = useState('')
  const navigate = useNavigate()

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (!texto.trim()) return
    precarregarIndiceBusca()
    // o menu ocupa uma entrada do histórico: a busca entra no lugar dela
    navigate(caminhoDaBusca(texto), { replace: noMenu })
    setTexto('')
    aoBuscar?.()
  }

  return (
    <form onSubmit={enviar} role="search" className="relative flex w-full min-w-0 items-center gap-1.5">
      {noMenu && <IconeLupa className="pointer-events-none absolute left-3 h-5 w-5 text-mavi-apoio" />}
      <input
        type="search"
        enterKeyHint="search"
        aria-label="buscar produto, remédio ou combustível"
        value={texto}
        onFocus={precarregarIndiceBusca}
        onPointerDown={precarregarIndiceBusca}
        onChange={(e) => {
          precarregarIndiceBusca()
          setTexto(e.target.value)
        }}
        placeholder="buscar em tudo..."
        className={
          noMenu
            ? 'h-12 min-w-0 flex-1 rounded-2xl border border-mavi-borda bg-mavi-fundo pl-11 pr-3 text-base text-mavi-texto placeholder:text-mavi-apoio focus:border-mavi-escuro'
            : 'min-h-[44px] min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-marca-700 focus:ring-2 focus:ring-marca-300'
        }
      />
      {!noMenu && (
        <button
          type="submit"
          aria-label="Buscar em tudo"
          className="min-h-[44px] shrink-0 rounded-lg bg-marca-500 px-3 text-sm font-bold text-tinta-900 hover:bg-marca-400"
        >
          Buscar
        </button>
      )}
    </form>
  )
}
