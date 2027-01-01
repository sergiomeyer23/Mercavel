import type { AcaoParser, TamanhoEmbalagem, UnidadeCompra } from '../contratos'
import type { CasoEval, ItemEsperado, MatchEsperado, Medida } from './avaliador'

interface DetalhesDoItem {
  quantidade?: number
  unidade?: UnidadeCompra
  tamanho?: [valor: number, unidade: TamanhoEmbalagem['unidade']]
  outrasMedidas?: Medida[]
  marca?: string
  restricoes?: string[]
  restricoesProibidas?: string[]
}

export const NAO_ENCONTRADO: MatchEsperado = { estado: 'nao_encontrado' }
export const AMBIGUO: MatchEsperado = { estado: 'ambiguo' }
export const POR_KG: MatchEsperado = { estado: 'por_kg' }

export function tipo(tipos: string | string[], nome?: RegExp): MatchEsperado {
  return { estado: 'resolvido', tipos: [tipos].flat(), nome }
}

export function item(
  termos: string | string[],
  match: MatchEsperado | null,
  detalhes: DetalhesDoItem = {},
): ItemEsperado {
  const { tamanho } = detalhes
  return {
    termos: [termos].flat(),
    medidas: [
      {
        quantidade: detalhes.quantidade ?? 1,
        unidade: detalhes.unidade ?? 'un',
        tamanho: tamanho ? { valor: tamanho[0], unidade: tamanho[1] } : null,
      },
      ...(detalhes.outrasMedidas ?? []),
    ],
    marca: detalhes.marca ?? null,
    restricoes: detalhes.restricoes ?? [],
    restricoesProibidas: detalhes.restricoesProibidas ?? [],
    match,
  }
}

const ACOES_DE_INCLUSAO: AcaoParser[] = ['adicionar', 'montar_lista']

export function inclui(frase: string, ...itens: ItemEsperado[]): CasoEval {
  return { frase, acoes: ACOES_DE_INCLUSAO, itens }
}

export function comando(
  frase: string,
  acoes: AcaoParser | AcaoParser[],
  resto: Partial<Omit<CasoEval, 'frase' | 'acoes'>> = {},
): CasoEval {
  return { frase, acoes: [acoes].flat(), itens: [], ...resto }
}
