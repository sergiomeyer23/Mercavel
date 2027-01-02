'use client'

import { useEffect } from 'react'
import { useListaAtual } from '../../gondola/lista-atual'
import { HREF_COMPARAR_LISTA } from '../../lista-unificada'
import { Link } from '../../navegacao'
import { IconeSalvo } from '../portal/Icones'
import { textoListaSalva } from './textos-painel'

const DURACAO_MS = 5000

interface PropsAvisoListaSalva {
  /** Classe com o `bottom`: sempre acima do flutuante. */
  posicao: string
  aoSumir: () => void
}

export function AvisoListaSalva({ posicao, aoSumir }: PropsAvisoListaSalva) {
  const { pendentes } = useListaAtual()

  useEffect(() => {
    const timer = setTimeout(aoSumir, DURACAO_MS)
    return () => clearTimeout(timer)
  }, [aoSumir])

  return (
    <div
      role="status"
      className={`fixed right-4 z-[60] flex h-14 w-[min(340px,calc(100vw-32px))] items-center gap-3 rounded-2xl bg-[#12212B] pl-4 pr-2 text-base text-white shadow-mavi lg:right-6 ${posicao}`}
    >
      <IconeSalvo className="h-6 w-6 shrink-0 text-mavi-primario" />
      <p className="flex-1 whitespace-nowrap">{textoListaSalva(pendentes.length)}</p>
      <Link
        to={HREF_COMPARAR_LISTA}
        onClick={aoSumir}
        className="flex min-h-[44px] items-center border-l border-white/15 px-3 font-semibold text-mavi-primario"
      >
        Comparar
      </Link>
    </div>
  )
}
