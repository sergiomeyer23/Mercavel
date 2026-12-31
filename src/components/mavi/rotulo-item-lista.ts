export interface RotuloItemLista {
  nome: string
  medida: string | null
}

const MEDIDA_NO_FIM = /^(.*?)\s*(\d+(?:[.,]\d+)?)\s*(kg|g|mg|l|ml|un|unidade|unidades)$/i

function normalizarUnidade(unidade: string): string {
  const minuscula = unidade.toLowerCase()
  if (minuscula === 'l') return 'L'
  if (minuscula.startsWith('unidade')) return 'un'
  return minuscula
}

/** Separa só a medida final do rótulo já resolvido, sem alterar o nome do produto. */
export function separarNomeMedida(rotulo: string): RotuloItemLista {
  const limpo = rotulo.trim().replace(/\s+/g, ' ')
  const encontrado = MEDIDA_NO_FIM.exec(limpo)
  if (!encontrado || !encontrado[1].trim()) return { nome: limpo, medida: null }

  return {
    nome: encontrado[1].trim(),
    medida: `${encontrado[2].replace('.', ',')} ${normalizarUnidade(encontrado[3])}`,
  }
}
