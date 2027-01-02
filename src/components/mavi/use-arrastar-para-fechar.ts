'use client'

import { useRef } from 'react'
import type { PointerEvent, RefObject } from 'react'

const DISTANCIA_PARA_FECHAR_PX = 96

interface GestosDeArrastar {
  onPointerDown: (e: PointerEvent<HTMLElement>) => void
  onPointerMove: (e: PointerEvent<HTMLElement>) => void
  onPointerUp: (e: PointerEvent<HTMLElement>) => void
  onPointerCancel: () => void
}

/**
 * Arrastar para baixo fecha, e só pela alça e pelo cabeçalho (`data-mavi-arrastar`): na conversa o
 * mesmo gesto é rolagem. No desktop o painel é lateral e não arrasta.
 */
export function useArrastarParaFechar(
  painelRef: RefObject<HTMLElement | null>,
  aoFechar: () => void,
): GestosDeArrastar {
  const inicioRef = useRef<{ ponteiro: number; y: number } | null>(null)

  function soltar() {
    inicioRef.current = null
    painelRef.current?.style.removeProperty('transform')
  }

  return {
    onPointerDown(e) {
      if (!(e.target instanceof Element) || window.matchMedia('(min-width: 1024px)').matches) return
      if (!e.target.closest('[data-mavi-arrastar]') || e.target.closest('a, button')) return
      inicioRef.current = { ponteiro: e.pointerId, y: e.clientY }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove(e) {
      const inicio = inicioRef.current
      if (!inicio || inicio.ponteiro !== e.pointerId || !painelRef.current) return
      painelRef.current.style.transform = `translateY(${Math.max(0, e.clientY - inicio.y)}px)`
    },
    onPointerUp(e) {
      const inicio = inicioRef.current
      if (!inicio || inicio.ponteiro !== e.pointerId) return
      const distancia = e.clientY - inicio.y
      soltar()
      if (distancia >= DISTANCIA_PARA_FECHAR_PX) aoFechar()
    },
    onPointerCancel: soltar,
  }
}
