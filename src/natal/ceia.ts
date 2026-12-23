import { precosDisponiveis } from '../calculos'
import type { Price, Product } from '../types'

// Itens da ceia que existem na base com preço em 2+ mercados (22/12/2026). Peru, chester e tender não estão na base.
export const ITENS_DA_CEIA = [
  {
    id: 'panettone-bauducco-frutas-cristalizadas-400g-759024',
    nome: 'Panettone Bauducco frutas',
    medida: '400 g',
  },
  { id: 'espumante-aurora-zero-alcool-750ml-4aeffa', nome: 'Espumante Aurora sem álcool', medida: '750 ml' },
  { id: 'nozes-sem-casca-la-violetera-100g-3cbb57', nome: 'Nozes La Violetera sem casca', medida: '100 g' },
  {
    id: 'uva-passa-escura-sem-semente-la-violetera-150g-83dcf4',
    nome: 'Uva-passa La Violetera',
    medida: '150 g',
  },
  {
    id: 'farofa-de-mandioca-tradicional-yoki-pacote-400g-6b9351',
    nome: 'Farofa Yoki tradicional',
    medida: '400 g',
  },
  { id: 'lentilha-geriba-500g-aa5cb9', nome: 'Lentilha Geriba', medida: '500 g' },
]

export interface ItemDaCeia {
  id: string
  nome: string
  medida: string
  foto: string | null
  menor: number
  mercadoMenor: string
  maior: number
  mercadoMaior: string
}

export interface Ceia {
  itens: ItemDaCeia[]
  /** soma de cada item no mercado em que ele custa menos */
  menorTotal: number
  /** soma de cada item no mercado em que ele custa mais */
  maiorTotal: number
}

const centavos = (v: number) => Math.round(v * 100) / 100

/** Preço normal (sem clube) e em estoque; item que não dá pra comparar em 2 mercados fica de fora. */
export function montarCeia(
  produto: (id: string) => Product | undefined,
  precos: (id: string) => Price[] | undefined,
  nomes: Record<string, string>,
): Ceia | null {
  const itens = ITENS_DA_CEIA.flatMap(({ id, nome, medida }): ItemDaCeia[] => {
    const lista = precosDisponiveis(precos(id))
    const menor = lista[0]
    const maior = lista.at(-1)
    if (!menor || !maior || menor.marketId === maior.marketId) return []
    return [
      {
        id,
        nome,
        medida,
        foto: produto(id)?.imageUrl ?? null,
        menor: menor.price,
        mercadoMenor: nomes[menor.marketId] ?? menor.marketId,
        maior: maior.price,
        mercadoMaior: nomes[maior.marketId] ?? maior.marketId,
      },
    ]
  })
  if (itens.length === 0) return null
  return {
    itens,
    menorTotal: centavos(itens.reduce((t, i) => t + i.menor, 0)),
    maiorTotal: centavos(itens.reduce((t, i) => t + i.maior, 0)),
  }
}
