'use client'

import { useEffect } from 'react'
import type { RefObject } from 'react'

const FOCAVEIS = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled])'

function prenderFoco(e: KeyboardEvent, janela: HTMLElement): void {
  const focaveis = [...janela.querySelectorAll<HTMLElement>(FOCAVEIS)].filter(
    (elemento) => elemento.getClientRects().length > 0,
  )
  const primeiro = focaveis[0]
  const ultimo = focaveis.at(-1)
  if (!primeiro || !ultimo) {
    e.preventDefault()
    return
  }
  const atual = document.activeElement
  const fora = !janela.contains(atual)
  if (e.shiftKey && (fora || atual === primeiro || atual === janela)) {
    e.preventDefault()
    ultimo.focus()
  } else if (!e.shiftKey && (fora || atual === ultimo)) {
    e.preventDefault()
    primeiro.focus()
  }
}

/** Página parada atrás, foco preso dentro e Esc fechando, só enquanto a janela está aberta. */
export function useJanelaModal(
  aberto: boolean,
  aoFechar: () => void,
  janelaRef: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!aberto) return
    const overflowAnterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const janela = janelaRef.current
    if (janela && !janela.contains(document.activeElement)) janela.focus({ preventScroll: true })

    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') aoFechar()
      else if (e.key === 'Tab' && janela) prenderFoco(e, janela)
    }
    window.addEventListener('keydown', tecla)
    return () => {
      document.body.style.overflow = overflowAnterior
      window.removeEventListener('keydown', tecla)
    }
  }, [aberto, aoFechar, janelaRef])
}
