import Image from 'next/image'
import type { MensagemChat } from './tipos-painel'

interface PropsBalaoMensagem {
  autor: MensagemChat['autor']
  texto: string
  /** Só na primeira fala da Mavi em cada vez dela; nas seguintes o recuo mantém o alinhamento. */
  comAvatar?: boolean
}

export function BalaoMensagem({ autor, texto, comAvatar = false }: PropsBalaoMensagem) {
  if (autor === 'pessoa') {
    return (
      <div
        data-autor="pessoa"
        className="ml-auto max-w-[82%] whitespace-pre-line break-words rounded-[20px] rounded-br-md bg-mavi-primario px-4 py-3.5 text-base leading-normal text-white"
      >
        {texto}
      </div>
    )
  }

  return (
    <div className="flex items-start gap-2">
      {comAvatar ? (
        <Image
          src="/mavi/oficial.svg"
          alt=""
          width={420}
          height={298}
          className="h-8 w-8 shrink-0 rounded-full border border-mavi-borda bg-mavi-suave object-cover"
          unoptimized
        />
      ) : (
        <span aria-hidden="true" className="w-8 shrink-0" />
      )}
      <div
        data-autor="mavi"
        className="max-w-[82%] whitespace-pre-line break-words rounded-[20px] rounded-bl-md bg-white px-4 py-3.5 text-base leading-normal text-mavi-texto shadow-sm"
      >
        {texto}
      </div>
    </div>
  )
}
