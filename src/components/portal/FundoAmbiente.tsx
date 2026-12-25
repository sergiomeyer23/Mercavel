'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { VideoDoPortal } from '../../servidor-portal'

// Fundo da página inteira: imagem escura de placeholder (sempre), por cima o vídeo ambiente de Cascavel
// (só se houver arquivo em public/video/, ver docs/video-ambiente.md) e um gradiente escuro pra manter
// o contraste do texto. O botão de pausa só aparece quando há vídeo de verdade tocando: nada de controle
// pra um vídeo que não existe. Com "reduzir movimento" ligado no sistema, o vídeo já abre pausado.
const REDUZIR_MOVIMENTO = '(prefers-reduced-motion: reduce)'
const TELA_DESKTOP = '(min-width: 1024px)'

function assinarMovimentoReduzido(avisar: () => void) {
  const consulta = window.matchMedia(REDUZIR_MOVIMENTO)
  consulta.addEventListener('change', avisar)
  return () => consulta.removeEventListener('change', avisar)
}

function economiaDeDadosAtiva() {
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true
}

export default function FundoAmbiente({ video: arquivo }: { video: VideoDoPortal | null }) {
  const video = useRef<HTMLVideoElement>(null)
  const [pronto, setPronto] = useState(false)
  // vídeo só carrega em desktop após a primeira pintura, respeitando saveData e prefers-reduced-motion
  const [montarVideo, setMontarVideo] = useState(false)
  // "reduzir movimento" no sistema: no servidor (e na hidratação) vale falso; no navegador vale o que a pessoa ligou
  const reduzirMovimento = useSyncExternalStore(
    assinarMovimentoReduzido,
    () => window.matchMedia(REDUZIR_MOVIMENTO).matches,
    () => false,
  )
  // null = segue o sistema; depois que a pessoa aperta o botão, vale a escolha dela
  const [escolha, setEscolha] = useState<boolean | null>(null)
  const pausado = escolha ?? reduzirMovimento

  useEffect(() => {
    if (!arquivo || reduzirMovimento || economiaDeDadosAtiva()) return
    if (!window.matchMedia(TELA_DESKTOP).matches) return
    const agendar = () => {
      if ('requestIdleCallback' in window) {
        const id = requestIdleCallback(() => setMontarVideo(true), { timeout: 2500 })
        return () => cancelIdleCallback(id)
      }
      const id = setTimeout(() => setMontarVideo(true), 600)
      return () => clearTimeout(id)
    }
    if (document.readyState === 'complete') return agendar()
    let cancelarIdle = () => {}
    const aoCarregar = () => {
      cancelarIdle = agendar()
    }
    window.addEventListener('load', aoCarregar, { once: true })
    return () => {
      window.removeEventListener('load', aoCarregar)
      cancelarIdle()
    }
  }, [arquivo, reduzirMovimento])

  useEffect(() => {
    const el = video.current
    if (!el || !montarVideo) return
    // o atributo "muted" do React não vale pro autoplay em todo navegador: define na propriedade
    el.muted = true
    if (!pausado) void el.play().catch(() => {})
  }, [montarVideo, pausado])

  // o vídeo pode já ter carregado antes da hidratação (o evento não vem de novo): confere pelo ref
  const marcarSeCarregado = useCallback((el: HTMLVideoElement | null) => {
    video.current = el
    if (el && el.readyState >= 2) setPronto(true)
  }, [])

  // pausa quando o sistema pede menos movimento (ou a pessoa pausou); retomar é feito no clique
  useEffect(() => {
    if (pausado) video.current?.pause()
  }, [pausado])

  function alternar() {
    const el = video.current
    if (!el) return
    const novo = !pausado
    setEscolha(novo)
    if (!novo) void el.play()
  }

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-30 bg-[#0b1114] bg-cover bg-bottom"
        style={{ backgroundImage: "url('/fundo/cascavel-noite.svg')" }}
      />
      {arquivo && montarVideo && (
        <video
          ref={marcarSeCarregado}
          aria-hidden="true"
          tabIndex={-1}
          autoPlay
          loop
          muted
          playsInline
          disablePictureInPicture
          preload="none"
          poster="/fundo/cascavel-noite.svg"
          onLoadedData={() => setPronto(true)}
          className="fixed inset-0 -z-20 h-full w-full object-cover"
        >
          {arquivo.fontes.map((v) => (
            <source key={v.src} src={v.src} type={v.type} />
          ))}
        </video>
      )}
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-gradient-to-r from-[#071615]/80 via-[#081617]/50 to-[#081617]/30" />
      <div aria-hidden="true" className="fixed inset-0 -z-10 bg-gradient-to-b from-[#0b1114]/60 via-[#0b1114]/40 to-[#0b1114]/90" />

      {pronto && arquivo && (
        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-[#12191d]/80 pl-3 pr-1 text-sm text-slate-200 backdrop-blur-md">
          <span aria-hidden="true" className={'h-1.5 w-1.5 rounded-full ' + (pausado ? 'bg-slate-500' : 'bg-emerald-400')} />
          <span className="sr-only sm:not-sr-only">{arquivo.legenda}</span>
          <button
            type="button"
            onClick={alternar}
            aria-pressed={pausado}
            className="rounded-full px-2.5 py-2 font-medium text-white hover:bg-white/10"
          >
            {pausado ? 'Retomar vídeo' : 'Pausar vídeo'}
          </button>
        </div>
      )}
    </>
  )
}
