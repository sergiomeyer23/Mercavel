'use client'

import { useEffect } from 'react'
import type { RefObject } from 'react'
import type { AvisoDaCesta } from './AvisoCesta'

const RESPIRO_PX = 8

/**
 * O + tocado não fica na faixa da barra fixa: se estiver nela, a página rola só o que falta para ele
 * aparecer logo acima. Depende do aviso inteiro, e não do botão: tocar de novo no mesmo + confere de novo.
 */
export function useRevelarBotaoTocado(barraRef: RefObject<HTMLElement | null>, aviso: AvisoDaCesta): void {
  useEffect(() => {
    const barra = barraRef.current
    if (!barra || !aviso.botao?.isConnected) return
    const topoDaBarra = barra.getBoundingClientRect().top
    const baseDoBotao = aviso.botao.getBoundingClientRect().bottom
    if (baseDoBotao <= topoDaBarra) return
    const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollBy({
      top: baseDoBotao + RESPIRO_PX - topoDaBarra,
      behavior: semMovimento ? 'instant' : 'smooth',
    })
  }, [barraRef, aviso])
}
