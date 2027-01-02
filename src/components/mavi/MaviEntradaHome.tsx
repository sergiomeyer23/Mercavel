'use client'

import Image from 'next/image'
import { useEffect, useRef } from 'react'
import { registrarEvento } from '../../eventos'
import { definirCardHomeVisivel } from './card-home-visivel'
import { EVENTO_ABRIR_MAVI } from './evento-widget'

export function MaviEntradaHome() {
  const cardRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const card = cardRef.current
    if (!card) return
    const observador = new IntersectionObserver(([entrada]) => definirCardHomeVisivel(entrada.isIntersecting), {
      threshold: 0.25,
    })
    observador.observe(card)
    return () => {
      observador.disconnect()
      definirCardHomeVisivel(false)
    }
  }, [])

  function abrir() {
    registrarEvento('mavi_aberta', { origem: 'home' })
    window.dispatchEvent(new Event(EVENTO_ABRIR_MAVI))
  }

  return (
    <section
      ref={cardRef}
      aria-labelledby="mavi-titulo"
      className="flex max-w-2xl items-center gap-3 rounded-[20px] border border-mavi-claro bg-mavi-suave p-4 max-md:mt-20 md:mb-8 md:gap-4 md:rounded-3xl md:border-mavi-borda md:bg-transparent md:bg-gradient-to-br md:from-mavi-suave md:to-white md:p-5 md:shadow-sm"
    >
      <Image
        src="/mavi/oficial.svg"
        alt="Mavi, assistente de compras do Mercavel, segurando lápis e prancheta de lista"
        width={420}
        height={298}
        className="h-24 w-24 shrink-0 object-contain md:h-32 md:w-32"
        unoptimized
      />
      <div className="min-w-0">
        <h2 id="mavi-titulo" className="text-xl font-extrabold tracking-tight text-mavi-texto max-[380px]:text-lg md:text-2xl">
          Bora montar sua lista?
        </h2>
        <p className="mt-1 text-sm leading-5 text-mavi-apoio md:hidden">
          A Mavi monta pela conversa. Depois você compara nos mercados.
        </p>
        <p className="mt-1 text-base text-mavi-apoio max-md:hidden">
          A Mavi monta sua lista de compras pela conversa. Depois você compara os preços nos mercados. É
          grátis e sem cadastro.
        </p>
        <button
          type="button"
          onClick={abrir}
          className="mt-3 inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-mavi-escuro px-5 md:bg-mavi-primario py-2.5 text-base font-semibold text-white hover:brightness-95"
        >
          Montar com a Mavi
        </button>
      </div>
    </section>
  )
}
