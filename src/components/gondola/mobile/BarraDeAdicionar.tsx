'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent, RefObject } from 'react'
import { registrarEvento } from '../../../eventos'
import type { Sugestao } from '../../../gondola/equivalente'
import type { ResumoDaLista } from '../../../gondola/lista-mobile-regras'
import { LIMITES_COMPRA } from '../../../gondola/tipos'
import { EVENTO_ABRIR_MAVI } from '../../mavi/evento-widget'
import { BarraDeProgresso } from './TopoDaLista'

const MIN_LETRAS_SUGESTAO = 2

interface PropsDaBarra {
  campoRef: RefObject<HTMLInputElement | null>
  resumo: ResumoDaLista
  /** null enquanto a base não chegou: adicionar o texto livre funciona do mesmo jeito. */
  sugerir: ((texto: string) => Sugestao[]) | null
  aoFocar: () => void
  aoAdicionar: (nome: string, produtoId?: string) => void
}

/** Sempre no fluxo e `sticky`: fixa no topo sem trocar de posição, então a lista não salta. */
export function BarraDeAdicionar({ campoRef, resumo, sugerir, aoFocar, aoAdicionar }: PropsDaBarra) {
  const [texto, setTexto] = useState('')
  const [focado, setFocado] = useState(false)
  const sentinelaRef = useRef<HTMLDivElement>(null)
  const [fixa, setFixa] = useState(false)
  const termo = texto.trim()
  const sugestoes = focado && sugerir && termo.length >= MIN_LETRAS_SUGESTAO ? sugerir(termo) : []

  useEffect(() => {
    const sentinela = sentinelaRef.current
    if (!sentinela) return
    const observador = new IntersectionObserver(([entrada]) => setFixa(!entrada.isIntersecting))
    observador.observe(sentinela)
    return () => observador.disconnect()
  }, [])

  function adicionar(nome: string, produtoId?: string) {
    if (!nome) return
    aoAdicionar(nome, produtoId)
    setTexto('')
    campoRef.current?.focus({ preventScroll: true })
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    adicionar(termo)
  }

  function tecla(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Escape' || !texto) return
    e.stopPropagation()
    setTexto('')
  }

  function abrirMavi() {
    registrarEvento('mavi_aberta', { origem: 'lista' })
    window.dispatchEvent(new Event(EVENTO_ABRIR_MAVI))
  }

  return (
    <>
      <div ref={sentinelaRef} aria-hidden="true" className="-mt-px h-px" />
      <div
        data-barra-de-adicionar=""
        className="sticky top-0 z-30 bg-white px-4 pb-1 pt-1.5 tela-baixa:pb-[3px] tela-baixa:pt-px"
      >
        <form
          onSubmit={enviar}
          className="flex h-14 items-center rounded-2xl border border-mavi-borda bg-[#F1F4F2] pr-1.5 has-[input:focus]:border-mavi-escuro has-[input:focus]:ring-2 has-[input:focus]:ring-mavi-primario/50 tela-baixa:h-[46px]"
        >
          <input
            ref={campoRef}
            type="text"
            aria-label="Adicionar item"
            placeholder="Adicionar item ou falar com a Mavi"
            value={texto}
            maxLength={LIMITES_COMPRA.maxNomeItem}
            autoComplete="off"
            enterKeyHint="done"
            onFocus={() => {
              setFocado(true)
              aoFocar()
            }}
            onBlur={() => setFocado(false)}
            onKeyDown={tecla}
            onChange={(e) => setTexto(e.target.value)}
            className="h-full min-w-0 flex-1 rounded-2xl bg-transparent pl-3.5 text-base tracking-[-0.01em] text-mavi-texto outline-none focus-visible:outline-none max-[379px]:placeholder:text-[15px] max-[379px]:placeholder:tracking-[-0.02em] placeholder:text-mavi-apoio"
          />
          <button
            type="button"
            aria-label="Abrir a Mavi para montar lista"
            aria-haspopup="dialog"
            onClick={abrirMavi}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
          >
            <Image
              src="/mavi/oficial.svg"
              alt=""
              width={420}
              height={298}
              className="h-10 w-10 rounded-full bg-mavi-claro object-cover"
              unoptimized
            />
          </button>
        </form>

        {focado && termo && (
          // O toque não pode tirar o foco do campo antes do clique: a lista sumiria embaixo do dedo.
          <ul
            aria-label="Sugestões"
            onMouseDown={(e) => e.preventDefault()}
            className="absolute inset-x-4 top-full max-h-[40dvh] overflow-y-auto rounded-2xl border border-mavi-borda bg-white py-1 shadow-mavi"
          >
            <OpcaoDeAdicionar rotulo={`Adicionar "${termo}"`} forte aoEscolher={() => adicionar(termo)} />
            {sugestoes.map((sugestao) => (
              <OpcaoDeAdicionar
                key={sugestao.produtoId}
                rotulo={sugestao.nome}
                aoEscolher={() => adicionar(sugestao.nome, sugestao.produtoId)}
              />
            ))}
          </ul>
        )}

        {resumo.totalItens > 0 && (
          <div
            data-progresso-fino=""
            className={`absolute inset-x-0 bottom-0 transition-opacity duration-[180ms] motion-reduce:transition-none ${fixa ? 'opacity-100' : 'opacity-0'}`}
          >
            <BarraDeProgresso pegos={resumo.pegos} total={resumo.totalItens} className="h-[3px]" />
          </div>
        )}
      </div>
    </>
  )
}

interface PropsDaOpcao {
  rotulo: string
  forte?: boolean
  aoEscolher: () => void
}

function OpcaoDeAdicionar({ rotulo, forte = false, aoEscolher }: PropsDaOpcao) {
  return (
    <li>
      <button
        type="button"
        onClick={aoEscolher}
        className={`min-h-[44px] w-full break-words px-4 py-2 text-left text-base leading-5 ${forte ? 'font-semibold text-mavi-escuro' : 'text-mavi-texto'}`}
      >
        {rotulo}
      </button>
    </li>
  )
}
