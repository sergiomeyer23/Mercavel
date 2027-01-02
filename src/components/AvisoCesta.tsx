'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useRef } from 'react'
import { useCelular } from '../gondola/use-celular'
import { useLugarDoAviso } from './use-lugar-do-aviso'

const HREF_COMPARACAO = '/lista?aba=comparar'

interface PropsAvisoCesta {
  nome: string | undefined
  aoAbrir: () => void
}

/** Aviso de que o produto entrou na comparação. Um por vez: o novo toma o lugar do anterior. */
export function AvisoCesta({ nome, aoAbrir }: PropsAvisoCesta) {
  const naHome = usePathname() === '/'
  const celular = useCelular()
  return naHome && celular ? (
    <AvisoCompacto nome={nome} aoAbrir={aoAbrir} />
  ) : (
    <AvisoCompleto nome={nome} aoAbrir={aoAbrir} />
  )
}

// Home no celular: barra inferior acima do avatar da Mavi (decisão do Sérgio em 02/01/2027). O avatar fica
// a 16px da borda e tem 48px; os 72px deixam 8px entre os dois. Dali ela sobe até o vão livre mais perto.
function AvisoCompacto({ nome, aoAbrir }: PropsAvisoCesta) {
  const barraRef = useRef<HTMLDivElement>(null)
  const { visivel, subida } = useLugarDoAviso(barraRef)
  return (
    <div
      ref={barraRef}
      role="status"
      aria-live="polite"
      data-testid="aviso-compacto"
      style={{ transform: `translateY(${-subida}px)` }}
      className={`fixed inset-x-4 bottom-[calc(72px+env(safe-area-inset-bottom))] z-50 flex h-11 items-center justify-between gap-2 rounded-2xl bg-mavi-texto pl-4 pr-1 text-sm text-white max-[380px]:pl-3 max-[380px]:text-[13px] ${visivel ? '' : 'pointer-events-none opacity-0'}`}
    >
      <p className="whitespace-nowrap">
        Adicionado para comparar{nome && <span className="sr-only">: {nome}</span>}
      </p>
      <Link
        href={HREF_COMPARACAO}
        onClick={aoAbrir}
        className="flex h-full shrink-0 items-center whitespace-nowrap rounded-2xl px-3 font-semibold text-mavi-primario"
      >
        Ver comparação
      </Link>
    </div>
  )
}

function AvisoCompleto({ nome, aoAbrir }: PropsAvisoCesta) {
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
