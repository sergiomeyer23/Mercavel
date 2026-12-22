'use client'

import { MAXIMO_ACOMPANHADOS, acompanhar, deixarDeAcompanhar, useAcompanhados } from '../acompanhados'
import { useHoje } from '../modo-clube'

/** Liga e desliga o acompanhamento de um produto. `preco` é o menor preço de hoje, sem clube. */
export default function AcompanharPreco({ productId, nome, preco }: { productId: string; nome: string; preco: number }) {
  const lista = useAcompanhados()
  const hoje = useHoje()
  const ligado = lista.some((i) => i.productId === productId)
  const cheio = !ligado && lista.length >= MAXIMO_ACOMPANHADOS
  return (
    <button
      type="button"
      aria-pressed={ligado}
      aria-label={`Acompanhar o preço de ${nome}`}
      disabled={hoje === null || cheio}
      title={cheio ? `A lista vai até ${MAXIMO_ACOMPANHADOS} produtos` : undefined}
      onClick={() =>
        ligado ? deixarDeAcompanhar(productId) : acompanhar({ productId, precoSalvo: preco, desde: hoje ?? '', alvo: null })
      }
      className={
        'min-h-[44px] shrink-0 whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-semibold transition disabled:opacity-60 ' +
        (ligado
          ? 'border-marca-600 bg-marca-50 text-marca-800'
          : 'border-gray-300 bg-white text-gray-600 hover:border-marca-500 hover:text-marca-700')
      }
    >
      {ligado ? '✓ acompanhando' : 'acompanhar preço'}
    </button>
  )
}
