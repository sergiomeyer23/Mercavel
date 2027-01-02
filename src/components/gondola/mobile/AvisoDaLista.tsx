'use client'

import { useEffect } from 'react'

const DURACAO_DO_AVISO_MS = 5000

export interface AvisoDaTela {
  /** Muda a cada aviso: o mesmo texto repetido reinicia a contagem. */
  chave: number
  texto: string
  desfazer?: () => void
}

interface PropsDoAviso {
  aviso: AvisoDaTela
  /** Sem rodapé na tela (teclado aberto), o aviso desce para perto do campo. */
  semRodape: boolean
  aoSumir: () => void
}

export function AvisoDaLista({ aviso, semRodape, aoSumir }: PropsDoAviso) {
  useEffect(() => {
    const timer = setTimeout(aoSumir, DURACAO_DO_AVISO_MS)
    return () => clearTimeout(timer)
  }, [aviso.chave, aoSumir])

  return (
    <div
      role="status"
      className={`fixed inset-x-4 z-40 flex min-h-[52px] items-center gap-3 rounded-2xl bg-[#12212B] pl-4 pr-1.5 text-sm text-white shadow-mavi ${semRodape ? 'bottom-3' : 'bottom-[calc(152px+env(safe-area-inset-bottom))]'}`}
    >
      <p className="line-clamp-3 min-w-0 flex-1 break-words py-2">{aviso.texto}</p>
      {aviso.desfazer && (
        <button
          type="button"
          onClick={aviso.desfazer}
          className="min-h-[44px] shrink-0 px-3 text-base font-bold text-mavi-primario"
        >
          Desfazer
        </button>
      )}
    </div>
  )
}
