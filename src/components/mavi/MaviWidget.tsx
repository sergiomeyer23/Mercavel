'use client'

import Image from 'next/image'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent, ReactPortal, RefObject } from 'react'
import { createPortal } from 'react-dom'
import { registrarEvento } from '../../eventos'
import { EVENTO_ABRIR_MAVI } from './evento-widget'
import { PainelSobDemanda } from './PainelSobDemanda'
import { widgetMaviVisivel } from './visibilidade-widget'

const ROTA_LISTA = '/lista'

// Na lista, a barra de fechar compra quebra em duas ou três linhas no celular e fica mais alta.
const POSICAO_NA_LISTA =
  'bottom-[calc(10rem+env(safe-area-inset-bottom))] sm:bottom-[calc(6rem+env(safe-area-inset-bottom))]'
const POSICAO_PADRAO = 'bottom-[calc(1rem+env(safe-area-inset-bottom))]'

export function MaviWidget() {
  const rota = usePathname()
  const visivel = widgetMaviVisivel(rota)
  const [aberto, setAberto] = useState(false)
  const [jaAbriu, setJaAbriu] = useState(false)
  const [rotaAnterior, setRotaAnterior] = useState(rota)
  const botaoRef = useRef<HTMLButtonElement>(null)

  // O layout raiz não desmonta: sem isto, o painel aberto cobriria a página nova (ex.: botão voltar).
  // Entrar ou sair de /mavi não fecha: lá o painel só se esconde e, na saída, volta como estava.
  if (rota !== rotaAnterior) {
    setRotaAnterior(rota)
    if (visivel && widgetMaviVisivel(rotaAnterior)) setAberto(false)
  }

  const abrir = useCallback((origem?: 'widget') => {
    // Quem abre pelo evento já registrou a própria origem; registrar aqui contaria a abertura em dobro.
    if (origem) registrarEvento('mavi_aberta', { origem })
    setJaAbriu(true)
    setAberto(true)
  }, [])

  const fechar = useCallback(() => {
    setAberto(false)
    botaoRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (!visivel) return
    const abrirPeloEvento = (): void => abrir()
    window.addEventListener(EVENTO_ABRIR_MAVI, abrirPeloEvento)
    return () => window.removeEventListener(EVENTO_ABRIR_MAVI, abrirPeloEvento)
  }, [abrir, visivel])

  return (
    <>
      {visivel && (
        <button
          ref={botaoRef}
          type="button"
          onClick={() => abrir('widget')}
          aria-label="Falar com a Mavi"
          aria-haspopup="dialog"
          aria-expanded={aberto}
          className={`fixed right-4 z-[60] flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-2 border-marca-500 bg-marca-50 shadow-lg hover:bg-marca-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-marca-300 ${rota === ROTA_LISTA ? POSICAO_NA_LISTA : POSICAO_PADRAO}`}
        >
          <Image
            src="/mavi/oficial.svg"
            alt=""
            width={420}
            height={298}
            className="h-full w-full rounded-full object-cover"
            unoptimized
          />
        </button>
      )}
      {jaAbriu && <JanelaMavi aberto={aberto && visivel} aoFechar={fechar} />}
    </>
  )
}

function useJanelaModal(
  aberto: boolean,
  aoFechar: () => void,
  janelaRef: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!aberto) return
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // Com a aba da lista ativa no celular, o campo do chat está escondido e não recebe o foco.
    const janela = janelaRef.current
    if (janela && !janela.contains(document.activeElement)) janela.focus({ preventScroll: true })
    function tecla(e: KeyboardEvent) {
      if (e.key === 'Escape') aoFechar()
    }
    window.addEventListener('keydown', tecla)
    return () => {
      document.body.style.overflow = anterior
      window.removeEventListener('keydown', tecla)
    }
  }, [aberto, aoFechar, janelaRef])
}

function JanelaMavi({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }): ReactPortal {
  const janelaRef = useRef<HTMLDivElement>(null)
  useJanelaModal(aberto, aoFechar, janelaRef)

  // Link para a rota atual não muda o pathname, então o clique também precisa fechar.
  function fecharAoNavegar(e: MouseEvent<HTMLDivElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !(e.target instanceof Element)) return
    const link = e.target.closest('a[href]')
    if (link && link.getAttribute('target') !== '_blank') aoFechar()
  }

  // Fechar só esconde: desmontar o painel apagaria a conversa da sessão.
  return createPortal(
    <div
      className={`fixed inset-0 z-[70] items-end bg-tinta-900/60 ${aberto ? 'flex' : 'hidden'}`}
      role="presentation"
      onMouseDown={(e) => {
        if (e.target !== e.currentTarget) return
        // Sem isto, o navegador tira do botão flutuante o foco que aoFechar acabou de devolver.
        e.preventDefault()
        aoFechar()
      }}
    >
      <div
        ref={janelaRef}
        role="dialog"
        aria-modal="true"
        aria-label="Mavi, assistente de compras do Mercavel"
        tabIndex={-1}
        onClick={fecharAoNavegar}
        className="flex h-[94dvh] w-full flex-col overflow-hidden bg-[#f5f8f7] shadow-2xl outline-none lg:absolute lg:bottom-4 lg:right-4 lg:h-[min(88dvh,54rem)] lg:w-[min(56rem,calc(100vw-2rem))] lg:rounded-3xl"
      >
        <PainelSobDemanda aoFechar={aoFechar} focarCampo={aberto} />
      </div>
    </div>,
    document.body,
  )
}
