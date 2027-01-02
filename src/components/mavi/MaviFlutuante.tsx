'use client'

import Image from 'next/image'
import { useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useListaAtual } from '../../gondola/lista-atual'
import { assinarCardHomeVisivel, lerCardHomeVisivel } from './card-home-visivel'
import { useRolando } from './use-rolando'

const TRANSICAO = 'duration-[180ms] ease-out motion-reduce:transition-none'

interface PropsMaviFlutuante {
  botaoRef: RefObject<HTMLButtonElement | null>
  aberto: boolean
  /** Classe com o `bottom`, que muda em /lista por causa da barra de fechar compra. */
  posicao: string
  aoAbrir: () => void
}

export function MaviFlutuante({ botaoRef, aberto, posicao, aoAbrir }: PropsMaviFlutuante) {
  const { pendentes } = useListaAtual()
  const cardVisivel = useSyncExternalStore(assinarCardHomeVisivel, lerCardHomeVisivel, () => false)
  const rolando = useRolando()
  const recolhido = rolando || cardVisivel

  return (
    <button
      ref={botaoRef}
      type="button"
      onClick={aoAbrir}
      aria-label="Abrir a Mavi para montar lista"
      aria-haspopup="dialog"
      aria-expanded={aberto}
      data-recolhido={recolhido}
      className={`fixed right-4 z-[60] flex items-center rounded-full border border-mavi-primario bg-white shadow-mavi transition-[min-width,height,padding] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-mavi-primario/40 lg:right-6 ${TRANSICAO} ${recolhido ? 'h-14 min-w-14 px-[5px]' : 'h-16 min-w-[156px] pl-2 pr-5'} ${posicao}`}
    >
      <Image
        src="/mavi/oficial.svg"
        alt=""
        width={420}
        height={298}
        className="h-11 w-11 shrink-0 rounded-full bg-mavi-suave object-cover"
        unoptimized
      />
      <span
        className={`overflow-hidden whitespace-nowrap text-left transition-[max-width,opacity] ${TRANSICAO} ${recolhido ? 'max-w-0 opacity-0' : 'max-w-[120px] opacity-100'}`}
      >
        <span className="block pl-2.5 text-[17px] font-bold leading-5 text-mavi-texto">Mavi</span>
        <span className="block pl-2.5 text-[13px] leading-[18px] text-mavi-apoio">montar lista</span>
      </span>
      {pendentes.length > 0 && (
        <span
          data-testid="selo-mavi"
          className="absolute -top-2 right-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-mavi-primario px-1 text-xs font-bold text-white"
        >
          {pendentes.length}
        </span>
      )}
    </button>
  )
}
