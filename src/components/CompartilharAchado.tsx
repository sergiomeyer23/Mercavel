'use client'

import { registrarEvento } from '../eventos'

// Botão "compartilhar no WhatsApp" dos cards de produto, combustível e remédio.
// O link vem pronto de src/compartilhar.ts; abre o WhatsApp (app no celular, site no computador).
const COR = {
  marca: 'border-marca-300 text-marca-700 hover:border-marca-400 hover:bg-marca-50',
  bomba: 'border-bomba-300 text-bomba-700 hover:border-bomba-400 hover:bg-bomba-50',
  farma: 'border-farma-300 text-farma-700 hover:border-farma-400 hover:bg-farma-50',
}

interface PropsCompartilharAchado {
  href: string
  cor: keyof typeof COR
  nome: string
  /** Na página do produto: registra `compartilhamento_whatsapp`, que no celular saía do cartão da home. */
  produtoId?: string
}

export default function CompartilharAchado({ href, cor, nome, produtoId }: PropsCompartilharAchado) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        if (produtoId) registrarEvento('compartilhamento_whatsapp', { produtoId, origem: 'produto' })
      }}
      className={`inline-flex items-center rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold transition ${COR[cor]}`}
    >
      Compartilhar no WhatsApp<span className="sr-only"> — {nome} (abre em outra aba)</span>
    </a>
  )
}
