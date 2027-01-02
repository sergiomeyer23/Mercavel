'use client'

import { useLayoutEffect, useState } from 'react'
import type { RefObject } from 'react'
import { acharTopoLivre, medirFaixasOcupadas, observarPaginaParada } from './mavi/use-lugar-livre'
import type { LimitesDoLugar, LugarLivre } from './mavi/use-lugar-livre'

const SELETOR_DO_AVATAR = 'button[data-avatar="true"]'
const DISTANCIA_DO_AVATAR_PX = 8
interface TentativaDeLugar {
  /** O que pode ficar embaixo da barra. */
  podeCobrir: string
  limites: LimitesDoLugar
}

const TENTATIVAS: TentativaDeLugar[] = [
  // Entre duas linhas de diferença (~120px cada, um vão só): cobre no máximo a barra de proporção, que
  // repete o que os dois preços já dizem.
  { podeCobrir: '[data-decorativo]', limites: { subida: 120, descida: 0, folga: 1 } },
  // Acima da primeira linha e no card da Mavi não há vão vazio: pode cobrir título e texto corrido por
  // 5 s, nunca preço, chip nem botão.
  {
    podeCobrir: '[data-decorativo], h1, h2, h3, p:not(:has(.tabular-nums))',
    limites: { subida: 220, descida: 0, folga: 1 },
  },
]

/** Topo do avatar da Mavi na tela, ou null com ele escondido. */
function lerTopoDoAvatar(avatar: Element | null): number | null {
  if (!avatar || getComputedStyle(avatar).visibility !== 'visible') return null
  return avatar.getBoundingClientRect().top
}

/** Topo do primeiro lugar que serve; sem nenhum, o padrão: a pessoa precisa saber que o produto entrou. */
function escolherTopo(esquerda: number, largura: number, topoPadrao: number, altura: number): number {
  for (const { podeCobrir, limites } of TENTATIVAS) {
    const ocupadas = medirFaixasOcupadas(esquerda, esquerda + largura, podeCobrir)
    const topo = acharTopoLivre(ocupadas, topoPadrao, altura, limites)
    if (topo !== null) return topo
  }
  return topoPadrao
}

/**
 * Lugar da barra "Adicionado para comparar": acima do avatar da Mavi, sem cobrir preço, chip nem botão.
 * Some enquanto a página rola, como o avatar.
 */
export function useLugarDoAviso(barraRef: RefObject<HTMLElement | null>): LugarLivre {
  const [lugar, setLugar] = useState<LugarLivre>({ visivel: false, subida: 0 })

  useLayoutEffect(() => {
    const avatar = document.querySelector(SELETOR_DO_AVATAR)
    let rolando = false

    function medir(): void {
      const barra = barraRef.current
      if (!barra) return
      rolando = false
      const { offsetTop, offsetLeft, offsetWidth, offsetHeight } = barra
      const topoDoAvatar = lerTopoDoAvatar(avatar) ?? Infinity
      const topoPadrao = Math.min(offsetTop, topoDoAvatar - DISTANCIA_DO_AVATAR_PX - offsetHeight)
      const topo = escolherTopo(offsetLeft, offsetWidth, topoPadrao, offsetHeight)
      setLugar({ visivel: true, subida: offsetTop - topo })
    }
    function esconder(): void {
      rolando = true
      setLugar((atual) => (atual.visivel ? { ...atual, visivel: false } : atual))
    }

    const desligar = observarPaginaParada(medir, esconder)
    // o avatar escolhe o lugar dele no mesmo instante: quando ele muda, a barra se ajeita
    const observador = new MutationObserver(() => {
      if (!rolando) medir()
    })
    if (avatar) observador.observe(avatar, { attributes: true, attributeFilter: ['class', 'style'] })
    return () => {
      desligar()
      observador.disconnect()
    }
  }, [barraRef])

  return lugar
}
