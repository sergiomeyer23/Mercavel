'use client'

import { useEffect, useRef, useState } from 'react'
import { BRANDS } from '../../components/brand/brand-config'
import ArvoreParada from './ArvoreParada'
import type { LuzesDaArvore } from './luzes'
import type { Palco } from './palco'

interface Props {
  luzes: LuzesDaArvore
  acesa: boolean
  /** a pessoa pediu para a árvore parar de girar */
  parada: boolean
  /** avisa quando a árvore em 3D entra (true) ou sai (false) */
  aoMudar?: (em3D: boolean) => void
  className?: string
}

/** espera a página terminar de abrir e o navegador ficar à toa */
function quandoSobrarTempo(fazer: () => void) {
  let cancelar = () => {}
  const esperar = () => {
    if ('requestIdleCallback' in window) {
      const id = requestIdleCallback(fazer, { timeout: 2500 })
      cancelar = () => cancelIdleCallback(id)
    } else {
      const id = setTimeout(fazer, 300)
      cancelar = () => clearTimeout(id)
    }
  }
  if (document.readyState === 'complete') esperar()
  else {
    window.addEventListener('load', esperar, { once: true })
    cancelar = () => window.removeEventListener('load', esperar)
  }
  return () => cancelar()
}

const economizaDados = () =>
  (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true

// Mostra a árvore desenhada e, quando ela chega perto da tela, baixa o 3D e troca uma pela outra. Sem WebGL,
// sem placa de vídeo, com economia de dados ou se algo falhar, a desenhada fica.
export default function Arvore3D({ luzes, acesa, parada, aoMudar, className = '' }: Props) {
  const pega = useRef<HTMLDivElement>(null)
  const caixa = useRef<HTMLDivElement>(null)
  const palco = useRef<Palco | null>(null)
  const pedido = useRef({ acesa, parada, aoMudar })
  const [em3D, setEm3D] = useState(false)
  const [mostraDesenho, setMostraDesenho] = useState(true)
  const { mercados, postos, farmacias } = luzes

  useEffect(() => {
    pedido.current = { acesa, parada, aoMudar }
    palco.current?.acender(acesa)
    palco.current?.parar(parada)
  }, [acesa, parada, aoMudar])

  useEffect(() => {
    if (economizaDados()) return
    // em telas pequenas (celular) ou com movimento reduzido, fica a árvore estática leve (sem baixar Three.js)
    if (!window.matchMedia('(min-width: 1024px)').matches) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const area = pega.current!
    const alvo = caixa.current!
    let vivo = true
    let cancelar = () => {}

    const mudar = (valor: boolean) => {
      setEm3D(valor)
      if (!valor) setMostraDesenho(true)
      pedido.current.aoMudar?.(valor)
    }
    const desistir = () => {
      palco.current?.desmontar()
      palco.current = null
      if (vivo) mudar(false)
    }
    const montar = async () => {
      try {
        const { montarPalco } = await import('./palco')
        if (!vivo) return
        palco.current = montarPalco({
          caixa: alvo,
          pega: area,
          luzes: { mercados, postos, farmacias },
          simbolo: BRANDS.mercavel.simbolo,
          acesa: pedido.current.acesa,
          parada: pedido.current.parada,
          aoAparecer: () => vivo && mudar(true),
          aoDesistir: desistir,
        })
      } catch {
        desistir()
      }
    }

    const perto = new IntersectionObserver(
      ([e]) => {
        if (!e!.isIntersecting) return
        perto.disconnect()
        cancelar = quandoSobrarTempo(() => void montar())
      },
      { rootMargin: '300px' },
    )
    perto.observe(area)
    return () => {
      vivo = false
      perto.disconnect()
      cancelar()
      palco.current?.desmontar()
      palco.current = null
    }
  }, [mercados, postos, farmacias])

  return (
    <div
      ref={pega}
      aria-hidden="true"
      className={
        'relative aspect-[4/5] select-none ' +
        (em3D ? 'touch-pan-y cursor-grab active:cursor-grabbing ' : '') +
        className
      }
    >
      {mostraDesenho && (
        <ArvoreParada
          luzes={luzes}
          className={'h-full w-full transition-opacity duration-700 ' + (em3D ? 'opacity-0' : '')}
        />
      )}
      {/* maior que a caixa, para o brilho e a neve não terminarem numa borda; a estrela e o pé caem no mesmo
          lugar da árvore desenhada */}
      <div
        ref={caixa}
        onTransitionEnd={() => em3D && setMostraDesenho(false)}
        className={
          'pointer-events-none absolute left-[-13.2%] top-[-13.6%] aspect-[4/5] w-[126.5%] transition-opacity duration-700 ' +
          (em3D ? '' : 'opacity-0')
        }
      />
    </div>
  )
}
