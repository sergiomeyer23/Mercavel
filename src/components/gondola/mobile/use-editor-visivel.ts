'use client'

import { useEffect } from 'react'
import type { RefObject } from 'react'

const RESPIRO_PX = 12

function alturaFixa(seletor: string): number {
  return document.querySelector(seletor)?.getBoundingClientRect().height ?? 0
}

/**
 * Mantém o item aberto inteiro à vista: acima do rodapé ao abrir e acima do teclado ao digitar. O
 * teclado só encolhe a área visual, então quem diz onde ele começa é o visualViewport.
 */
export function useEditorVisivel(editorRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const cartao = editorRef.current?.closest('li')
    if (!cartao) return

    function trazerParaAVista() {
      if (!cartao) return
      const visual = window.visualViewport
      const digitando = cartao.contains(document.activeElement) && document.activeElement?.tagName === 'INPUT'
      const baseVisual = visual ? visual.offsetTop + visual.height : window.innerHeight
      const base = digitando ? baseVisual : baseVisual - alturaFixa('[data-rodape-da-lista]')
      const topo = (visual?.offsetTop ?? 0) + alturaFixa('[data-barra-de-adicionar]')
      const { top, bottom } = cartao.getBoundingClientRect()
      const falta = bottom + RESPIRO_PX - base
      if (falta > 0) window.scrollBy({ top: Math.min(falta, Math.max(0, top - topo)), behavior: 'instant' })
    }

    function aoMudarTeclado() {
      if (cartao?.contains(document.activeElement)) trazerParaAVista()
    }

    trazerParaAVista()
    cartao.addEventListener('focusin', aoMudarTeclado)
    window.visualViewport?.addEventListener('resize', aoMudarTeclado)
    return () => {
      cartao.removeEventListener('focusin', aoMudarTeclado)
      window.visualViewport?.removeEventListener('resize', aoMudarTeclado)
    }
  }, [editorRef])
}
