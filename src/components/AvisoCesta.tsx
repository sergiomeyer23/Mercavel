'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRef } from 'react'
import { useCelular } from '../gondola/use-celular'
import { useRevelarBotaoTocado } from './use-revelar-botao-tocado'

const HREF_COMPARACAO = '/lista?aba=comparar'

/** Um objeto novo a cada produto adicionado. */
export interface AvisoDaCesta {
  nome: string | undefined
  /** O + que a pessoa tocou, quando quem chamou informou. */
  botao: HTMLElement | undefined
}

interface PropsAvisoCesta {
  aviso: AvisoDaCesta
  aoAbrir: () => void
}

/** Aviso de que o produto entrou na comparação. Um por vez: o novo toma o lugar do anterior. */
export function AvisoCesta({ aviso, aoAbrir }: PropsAvisoCesta) {
  const naHome = usePathname() === '/'
  const celular = useCelular()
  return naHome && celular ? (
    <AvisoCompacto aviso={aviso} aoAbrir={aoAbrir} />
  ) : (
    <AvisoCompleto nome={aviso.nome} aoAbrir={aoAbrir} />
  )
}

// Home no celular: barra fixa na base (decisão do Sérgio em 02/01/2027). Os 72px da direita são a coluna
// do avatar da Mavi: 16 de margem, 48 dele e 8 de respiro. Ele sobe e desce nessa coluna e some com o card
// à vista; com a coluna sempre reservada, a barra não o cobre nem muda de lugar.
function AvisoCompacto({ aviso, aoAbrir }: PropsAvisoCesta) {
  const barraRef = useRef<HTMLDivElement>(null)
  useRevelarBotaoTocado(barraRef, aviso)
  return (
    <div
      ref={barraRef}
      role="status"
      aria-live="polite"
      data-testid="aviso-compacto"
      className="fixed bottom-[calc(16px+env(safe-area-inset-bottom))] left-4 right-[72px] z-50 flex h-12 items-center justify-between gap-1 rounded-2xl bg-mavi-texto pl-3 pr-1 text-[13px] leading-[18px] text-white"
    >
      {/* em 360 e em 390 o texto quebra em duas linhas, que cabem na altura da barra */}
      <p>Adicionado para comparar{aviso.nome && <span className="sr-only">: {aviso.nome}</span>}</p>
      <Link
        href={HREF_COMPARACAO}
        onClick={aoAbrir}
        className="flex h-full shrink-0 items-center whitespace-nowrap rounded-2xl px-2 font-semibold text-mavi-primario"
      >
        Ver comparação
      </Link>
    </div>
  )
}

interface PropsAvisoCompleto {
  nome: string | undefined
  aoAbrir: () => void
}

function AvisoCompleto({ nome, aoAbrir }: PropsAvisoCompleto) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-50 mx-auto grid max-w-md grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-2xl bg-[#111214] px-4 py-2 text-sm text-white shadow-2xl sm:inset-x-auto sm:right-6 sm:mx-0"
    >
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-marca-500 text-sm font-bold text-tinta-900">
        ✓
      </span>
      <p className="font-semibold">Adicionado para comparar</p>
      <Link
        href={HREF_COMPARACAO}
        className="-mr-2 flex min-h-[44px] shrink-0 items-center px-2 text-sm font-semibold text-marca-400"
        onClick={aoAbrir}
      >
        Ver comparação
      </Link>
      {/* o nome usa a largura toda e não é cortado: é no fim dele que vem o tamanho do produto */}
      {nome && <p className="col-span-3 pb-1 text-gray-300">{nome}</p>}
    </div>
  )
}
