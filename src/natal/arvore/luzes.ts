// As luzes grandes da árvore: uma por lugar com preço na base, na cor da área dele.

export interface LuzesDaArvore {
  mercados: number
  postos: number
  farmacias: number
}

export const COR_DA_LUZ = { mercado: '#03E2A5', posto: '#FFC043', farmacia: '#FF7A84' } as const
export type TipoDeLuz = keyof typeof COR_DA_LUZ

/** espalha as cores raras pela árvore em vez de juntar tudo numa ponta */
export function distribuirLuzes({ mercados, postos, farmacias }: LuzesDaArvore): TipoDeLuz[] {
  const vagas = [
    ...Array.from({ length: mercados }, (_, i) => ({ tipo: 'mercado' as const, em: (i + 0.5) / mercados })),
    ...Array.from({ length: farmacias }, (_, i) => ({
      tipo: 'farmacia' as const,
      em: (i + 0.72) / farmacias,
    })),
    ...Array.from({ length: postos }, (_, i) => ({ tipo: 'posto' as const, em: (i + 0.5) / postos })),
  ]
  return vagas.sort((a, b) => a.em - b.em).map((v) => v.tipo)
}
