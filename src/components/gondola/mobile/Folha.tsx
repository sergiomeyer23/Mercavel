'use client'

import { useEffect, useRef } from 'react'
import type { ReactNode, ReactPortal } from 'react'
import { createPortal } from 'react-dom'
import { useJanelaModal } from '../../mavi/use-janela-modal'
import { IconeFechar } from '../../portal/Icones'

interface PropsDaFolha {
  titulo: string
  /** Estável entre renders: é dependência do listener de Esc. */
  aoFechar: () => void
  children: ReactNode
}

/** Folha que sobe do rodapé, com o mesmo movimento, fundo e trava de foco do painel da Mavi. */
export function Folha({ titulo, aoFechar, children }: PropsDaFolha): ReactPortal {
  const folhaRef = useRef<HTMLDivElement>(null)
  useJanelaModal(true, aoFechar, folhaRef)

  // Uma folha pode virar outra (Ações -> Menu do site): o botão tocado some e levaria o foco junto.
  useEffect(() => {
    folhaRef.current?.focus({ preventScroll: true })
  }, [titulo])

  return createPortal(
    <>
      <div
        role="presentation"
        data-testid="fundo-da-folha"
        className="mavi-fundo fixed inset-0 z-[70] touch-none bg-[rgba(6,26,42,0.48)]"
        onMouseDown={(e) => e.preventDefault()}
        onClick={aoFechar}
      />
      <div
        ref={folhaRef}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        tabIndex={-1}
        className="mavi-painel fixed inset-x-0 bottom-0 z-[71] flex max-h-[88dvh] flex-col rounded-t-3xl bg-white shadow-mavi outline-none focus-visible:outline-none"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 pl-4 pr-1.5 pt-2">
          <h2 className="min-w-0 break-words text-lg font-bold text-mavi-texto">{titulo}</h2>
          <button
            type="button"
            aria-label="Fechar"
            onClick={aoFechar}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-mavi-apoio"
          >
            <IconeFechar className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(16px+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </>,
    document.body,
  )
}

interface PropsDaOpcao {
  children: ReactNode
  detalhe?: ReactNode
  perigo?: boolean
  ligado?: boolean
  desabilitado?: boolean
  aoTocar: () => void
}

export const LINHA_DA_FOLHA =
  'flex min-h-[48px] w-full items-center justify-between gap-3 border-b border-[#EDF2EE] text-left text-base font-medium disabled:opacity-50'

/** `ligado` presente = interruptor; ausente = ação comum. */
export function OpcaoDaFolha({ children, detalhe, perigo, ligado, desabilitado, aoTocar }: PropsDaOpcao) {
  return (
    <button
      type="button"
      role={ligado === undefined ? undefined : 'switch'}
      aria-checked={ligado}
      disabled={desabilitado}
      onClick={aoTocar}
      className={`${LINHA_DA_FOLHA} ${perigo ? 'text-[#C62828]' : 'text-mavi-texto'}`}
    >
      <span className="min-w-0 break-words">{children}</span>
      {detalhe && <span className="shrink-0 text-sm font-normal text-mavi-apoio">{detalhe}</span>}
      {ligado !== undefined && (
        <span
          aria-hidden="true"
          className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 ${ligado ? 'justify-end bg-mavi-escuro' : 'bg-[#8A9891]'}`}
        >
          <span className="h-6 w-6 rounded-full bg-white shadow-sm" />
        </span>
      )}
    </button>
  )
}
