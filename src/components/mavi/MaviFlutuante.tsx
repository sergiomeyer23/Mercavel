'use client'

import Image from 'next/image'
import { useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useCelular } from '../../gondola/use-celular'
import { useListaAtual } from '../../gondola/lista-atual'
import { assinarCardHomeVisivel, lerCardHomeVisivel } from './card-home-visivel'
import { useLugarLivre } from './use-lugar-livre'
import { useRolando } from './use-rolando'

const TRANSICAO = 'duration-[180ms] ease-out motion-reduce:transition-none'

interface PropsMaviFlutuante {
  botaoRef: RefObject<HTMLButtonElement | null>
  aberto: boolean
  /** Classe com o `bottom`, que muda em /lista por causa da barra de fechar compra. */
  posicao: string
  /**
   * Na home, abaixo de md, o flutuante é só o avatar com o selo. Revogação parcial do despacho da Mavi
   * de 01/01/2027 (E01, E05, E07, E08 e E23), decidida pelo Sérgio em 02/01/2027 e válida só para a
   * home no celular. Nas outras rotas e no desktop continua a pílula.
   */
  naHome: boolean
  aoAbrir: () => void
}

export function MaviFlutuante({ botaoRef, aberto, posicao, naHome, aoAbrir }: PropsMaviFlutuante) {
  const { pendentes } = useListaAtual()
  const cardVisivel = useSyncExternalStore(assinarCardHomeVisivel, lerCardHomeVisivel, () => false)
  const rolando = useRolando()
  const avatar = useCelular() && naHome
  const { visivel: temLugar, subida } = useLugarLivre(botaoRef, avatar)
  const recolhido = rolando || cardVisivel
  const visivel = temLugar && !cardVisivel

  // As classes max-md valem já no HTML do build: no celular a pílula nunca pisca antes do avatar.
  // motion-safe na transição: max-md sozinho vem depois de motion-reduce no CSS e animaria mesmo assim.
  const formato = recolhido ? 'h-14 min-w-14 px-[5px]' : 'h-16 min-w-[156px] pl-2 pr-5'
  const formatoNaHome = naHome
    ? `max-md:h-12 max-md:w-12 max-md:min-w-0 max-md:justify-center max-md:p-0 motion-safe:max-md:transition-opacity ${visivel ? '' : 'max-md:invisible max-md:opacity-0 max-md:transition-none'}`
    : ''

  return (
    <button
      ref={botaoRef}
      type="button"
      onClick={aoAbrir}
      aria-label="Abrir a Mavi para montar lista"
      aria-haspopup="dialog"
      aria-expanded={aberto}
      data-recolhido={recolhido}
      data-avatar={avatar}
      style={avatar && subida !== 0 ? { transform: `translateY(${-subida}px)` } : undefined}
      className={`fixed right-4 z-[60] flex items-center rounded-full border border-mavi-primario bg-white shadow-mavi transition-[min-width,height,padding] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-mavi-primario/40 lg:right-6 ${TRANSICAO} ${formato} ${formatoNaHome} ${posicao}`}
    >
      <Image
        src="/mavi/oficial.svg"
        alt=""
        width={420}
        height={298}
        className={`h-11 w-11 shrink-0 rounded-full bg-mavi-suave object-cover ${naHome ? 'max-md:h-[42px] max-md:w-[42px]' : ''}`}
        unoptimized
      />
      <span
        className={`overflow-hidden whitespace-nowrap text-left transition-[max-width,opacity] ${TRANSICAO} ${recolhido ? 'max-w-0 opacity-0' : 'max-w-[120px] opacity-100'} ${naHome ? 'max-md:hidden' : ''}`}
      >
        <span className="block pl-2.5 text-[17px] font-bold leading-5 text-mavi-texto">Mavi</span>
        <span className="block pl-2.5 text-[13px] leading-[18px] text-mavi-apoio">montar lista</span>
      </span>
      {pendentes.length > 0 && (
        <span
          data-testid="selo-mavi"
          className={`absolute -top-2 right-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-mavi-primario px-1 text-xs font-bold text-white ${naHome ? 'max-md:-right-px max-md:-top-px max-md:h-[18px] max-md:min-w-[18px] max-md:bg-mavi-escuro max-md:text-[11px]' : ''}`}
        >
          {pendentes.length}
        </span>
      )}
    </button>
  )
}
