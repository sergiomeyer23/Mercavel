'use client'

import { criarListaGuardada, objetosUnicos, precoValido } from './guardado'

// "Acompanhar preço": a pessoa marca o produto e o site mostra, quando ela volta, o que baixou desde então.
// Fica só no aparelho. O preço comparado é o menor sem clube, que vale pra qualquer pessoa.

export interface Acompanhado {
  productId: string
  /** menor preço no dia em que a pessoa marcou */
  precoSalvo: number
  /** AAAA-MM-DD */
  desde: string
  /** avisar só quando chegar neste valor; null = avisar em qualquer queda */
  alvo: number | null
}

export const MAXIMO_ACOMPANHADOS = 100

export function validarAcompanhados(dados: unknown): Acompanhado[] {
  return objetosUnicos(dados, 'productId')
    .flatMap((i) =>
      precoValido(i.precoSalvo) && typeof i.desde === 'string' && !Number.isNaN(Date.parse(i.desde))
        ? [{ productId: i.productId as string, precoSalvo: i.precoSalvo, desde: i.desde, alvo: precoValido(i.alvo) ? i.alvo : null }]
        : [],
    )
    .slice(0, MAXIMO_ACOMPANHADOS)
}

export type Situacao = 'baixou' | 'esperando' | 'subiu' | 'sem-preco'

export function situacaoDoPreco(item: Acompanhado, atual: number | null): Situacao {
  if (atual === null) return 'sem-preco'
  if (item.alvo !== null ? atual <= item.alvo : atual < item.precoSalvo) return 'baixou'
  return atual > item.precoSalvo ? 'subiu' : 'esperando'
}

const lista = criarListaGuardada<Acompanhado>('mercavel-acompanhados', validarAcompanhados)
export const useAcompanhados = lista.useLista

export function acompanhar(item: Acompanhado) {
  lista.mudar((l) => [item, ...l.filter((i) => i.productId !== item.productId)])
}

export function deixarDeAcompanhar(productId: string) {
  lista.mudar((l) => l.filter((i) => i.productId !== productId))
}

export function mudarAlvo(productId: string, alvo: number | null) {
  lista.mudar((l) => l.map((i) => (i.productId === productId ? { ...i, alvo } : i)))
}
