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
      className="mb-8 flex max-w-2xl items-center gap-4 rounded-3xl border border-mavi-borda bg-gradient-to-br from-mavi-suave to-white p-4 shadow-sm sm:p-5"
    >
      <Image
        src="/mavi/oficial.svg"
        alt="Mavi, assistente de compras do Mercavel, segurando lápis e prancheta de lista"
        width={420}
        height={298}
        className="h-24 w-24 shrink-0 object-contain sm:h-32 sm:w-32"
        unoptimized
      />
      <div className="min-w-0">
        <h2 id="mavi-titulo" className="text-xl font-extrabold tracking-tight text-mavi-texto sm:text-2xl">
          Bora montar sua lista?
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-mavi-apoio sm:text-base">
          A Mavi monta sua lista de compras pela conversa. Depois você compara os preços nos mercados. É
          grátis e sem cadastro.
        </p>
        <button
          type="button"
          onClick={abrir}
          className="mt-3 inline-flex min-h-[48px] items-center justify-center rounded-2xl bg-mavi-primario px-5 py-2.5 text-base font-semibold text-white hover:brightness-95"
        >
          Montar com a Mavi
        </button>
      </div>
    </section>
  )
}
