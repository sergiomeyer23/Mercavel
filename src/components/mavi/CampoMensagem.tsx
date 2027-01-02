import { useId, useState } from 'react'
import type { FormEvent, KeyboardEvent, RefObject } from 'react'
import { IconeEnviar } from '../portal/Icones'
import { PLACEHOLDER_CAMPO } from './textos-painel'

interface PropsCampoMensagem {
  campoRef: RefObject<HTMLTextAreaElement | null>
  /** Devolve false quando a mensagem não saiu; aí o texto fica no campo. */
  aoEnviar: (texto: string) => boolean
}

export function CampoMensagem({ campoRef, aoEnviar }: PropsCampoMensagem) {
  const [texto, setTexto] = useState('')
  // Em /mavi existem dois painéis (o da página e o do widget, escondido): id fixo se repetiria.
  const campoId = useId()

  function enviar() {
    if (texto.trim() && aoEnviar(texto)) setTexto('')
    campoRef.current?.focus({ preventScroll: true })
  }

  function aoSubmeter(e: FormEvent) {
    e.preventDefault()
    enviar()
  }

  function aoTeclar(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || e.shiftKey) return
    e.preventDefault()
    enviar()
  }

  return (
    <form onSubmit={aoSubmeter} className="flex items-center gap-2">
      <label className="sr-only" htmlFor={campoId}>
        Sua lista ou pergunta para a Mavi
      </label>
      {/* textarea, e não input: lista colada em várias linhas precisa chegar inteira à Mavi.
          O placeholder encolhe em tela estreita para nunca ser cortado. */}
      <textarea
        id={campoId}
        ref={campoRef}
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={aoTeclar}
        rows={1}
        maxLength={1000}
        placeholder={PLACEHOLDER_CAMPO}
        className="block h-14 min-w-0 flex-1 resize-none rounded-full border border-mavi-borda bg-white px-4 py-[15px] text-base leading-6 text-mavi-texto [scrollbar-width:none] placeholder:whitespace-nowrap placeholder:text-[15px] placeholder:text-mavi-apoio focus:border-mavi-primario focus:outline-none focus:ring-2 focus:ring-mavi-claro max-[389px]:placeholder:text-[14px] [&::-webkit-scrollbar]:hidden"
      />
      <button
        type="submit"
        aria-label="Enviar mensagem"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-mavi-primario text-white hover:brightness-95"
      >
        <IconeEnviar className="h-6 w-6" />
      </button>
    </form>
  )
}
