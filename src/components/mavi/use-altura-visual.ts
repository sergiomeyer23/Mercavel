'use client'

import { useEffect } from 'react'
import type { RefObject } from 'react'

const VARIAVEL_ALTURA = '--mavi-altura-visual'

/**
 * No iOS o teclado cobre a página sem encolher `dvh`: só `visualViewport` sabe a área livre.
 * Publica essa altura no contêiner e acompanha o deslocamento que o navegador faz ao focar o campo.
 */
export function useAlturaVisual(ativo: boolean, alvoRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const visual = window.visualViewport
    const alvo = alvoRef.current
    if (!ativo || !visual || !alvo) return

    function medir() {
      if (!visual || !alvo) return
      // Com zoom de pinça a área visual encolhe sem teclado: encolher o painel junto atrapalharia.
      if (visual.scale > 1.01) return
      alvo.style.setProperty(VARIAVEL_ALTURA, `${visual.height}px`)
      alvo.style.top = `${visual.offsetTop}px`
    }

    medir()
    visual.addEventListener('resize', medir)
    visual.addEventListener('scroll', medir)
    return () => {
      visual.removeEventListener('resize', medir)
      visual.removeEventListener('scroll', medir)
      alvo.style.removeProperty(VARIAVEL_ALTURA)
      alvo.style.removeProperty('top')
    }
  }, [ativo, alvoRef])
}
