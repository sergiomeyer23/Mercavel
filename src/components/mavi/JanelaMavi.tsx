'use client'

import { useRef } from 'react'
import type { MouseEvent, ReactPortal } from 'react'
import { createPortal } from 'react-dom'
import { PainelSobDemanda } from './PainelSobDemanda'
import { useAlturaVisual } from './use-altura-visual'
import { useArrastarParaFechar } from './use-arrastar-para-fechar'
import { useJanelaModal } from './use-janela-modal'

interface PropsJanelaMavi {
  aberto: boolean
  aoFechar: () => void
  /** Saiu por um link do painel: fecha sem devolver rolagem nem mostrar aviso na página nova. */
  aoNavegar: () => void
}

export function JanelaMavi({ aberto, aoFechar, aoNavegar }: PropsJanelaMavi): ReactPortal {
  const areaRef = useRef<HTMLDivElement>(null)
  const painelRef = useRef<HTMLDivElement>(null)
  useJanelaModal(aberto, aoFechar, painelRef)
  useAlturaVisual(aberto, areaRef)
  const gestos = useArrastarParaFechar(painelRef, aoFechar)

  // Link para a rota atual não muda o pathname, então o clique também precisa fechar.
  function fecharAoNavegar(e: MouseEvent<HTMLDivElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !(e.target instanceof Element)) return
    const link = e.target.closest('a[href]')
    if (link && link.getAttribute('target') !== '_blank') aoNavegar()
  }

  // Fechar só esconde: desmontar o painel apagaria a conversa da sessão.
  return createPortal(
    <div className={aberto ? undefined : 'hidden'}>
      <div
        data-testid="fundo-mavi"
        role="presentation"
        className="mavi-fundo fixed inset-0 z-[70] touch-none bg-[rgba(6,26,42,0.48)] lg:bg-[rgba(6,26,42,0.24)]"
        onMouseDown={(e) => {
          // Sem isto, o navegador tira do botão flutuante o foco que aoFechar acabou de devolver.
          e.preventDefault()
        }}
        onClick={aoFechar}
      />
      <div
        ref={areaRef}
        className="pointer-events-none fixed inset-x-0 top-0 z-[71] flex h-[var(--mavi-altura-visual,100dvh)] items-end justify-end"
      >
        <div
          ref={painelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Mavi, assistente de compras do Mercavel"
          tabIndex={-1}
          onClick={fecharAoNavegar}
          {...gestos}
          className="mavi-painel pointer-events-auto flex max-h-full w-full flex-col overflow-hidden bg-white shadow-mavi outline-none focus-visible:outline-none max-lg:h-[88dvh] max-lg:rounded-t-3xl max-lg:has-[[data-mavi-cupom]]:h-[92dvh] lg:h-full lg:w-[400px]"
        >
          <div
            data-mavi-arrastar=""
            aria-hidden="true"
            className="flex h-5 shrink-0 touch-none items-center justify-center lg:hidden"
          >
            <span className="h-[5px] w-12 rounded-full bg-[#D8E2DC]" />
          </div>
          <PainelSobDemanda aoFechar={aoFechar} focarCampo={aberto} />
        </div>
      </div>
    </div>,
    document.body,
  )
}
