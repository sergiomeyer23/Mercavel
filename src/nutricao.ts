// Tabela nutricional do Open Food Facts, buscada pelo código de barras.
// A base do Mercavel já tem o EAN de 3.865 produtos; a consulta é feita no navegador,
// só quando a página do produto abre, e só pra categorias de comida.
// O Open Food Facts é um banco aberto e gratuito, sem chave de API.

export interface Nutriente {
  rotulo: string
  valor: number
  unidade: string
}

export interface TabelaNutricional {
  nome: string | null
  nota: string | null // Nutri-Score, de a a e
  nutrientes: Nutriente[]
  urlFonte: string
}

const CAMPOS: { chave: string; rotulo: string; unidade: string }[] = [
  { chave: 'energy-kcal_100g', rotulo: 'Valor energético', unidade: 'kcal' },
  { chave: 'fat_100g', rotulo: 'Gorduras totais', unidade: 'g' },
  { chave: 'saturated-fat_100g', rotulo: 'Gorduras saturadas', unidade: 'g' },
  { chave: 'carbohydrates_100g', rotulo: 'Carboidratos', unidade: 'g' },
  { chave: 'sugars_100g', rotulo: 'Açúcares', unidade: 'g' },
  { chave: 'proteins_100g', rotulo: 'Proteínas', unidade: 'g' },
  { chave: 'fiber_100g', rotulo: 'Fibras', unidade: 'g' },
  { chave: 'salt_100g', rotulo: 'Sal', unidade: 'g' },
  { chave: 'sodium_100g', rotulo: 'Sódio', unidade: 'g' },
]

// categorias que podem ter tabela nutricional; limpeza, higiene, pet e outros nem tentam
export const CATEGORIAS_COM_TABELA = new Set([
  'cat-mercearia',
  'cat-carnes',
  'cat-bebidas',
  'cat-laticinios',
  'cat-hortifruti',
  'cat-padaria',
  'cat-congelados',
  'cat-alimentos',
])

// extrai a tabela da resposta da API do Open Food Facts; null quando não há o que mostrar
export function tabelaNutricionalDe(resposta: unknown, ean: string): TabelaNutricional | null {
  if (!resposta || typeof resposta !== 'object') return null
  const { status, product } = resposta as { status?: number; product?: Record<string, unknown> }
  if (status !== 1 || !product || typeof product !== 'object') return null
  const nutrimentos = (product.nutriments ?? {}) as Record<string, unknown>
  const nutrientes: Nutriente[] = []
  for (const campo of CAMPOS) {
    const valor = nutrimentos[campo.chave]
    if (typeof valor === 'number' && Number.isFinite(valor)) {
      nutrientes.push({ rotulo: campo.rotulo, valor, unidade: campo.unidade })
    }
  }
  // sem energia em kcal, converte a de kJ
  if (!nutrientes.some((n) => n.rotulo === 'Valor energético')) {
    const kj = nutrimentos['energy_100g']
    if (typeof kj === 'number' && Number.isFinite(kj) && kj > 0) {
      nutrientes.unshift({ rotulo: 'Valor energético', valor: Math.round(kj / 4.184), unidade: 'kcal' })
    }
  }
  if (nutrientes.length === 0) return null
  const nota = typeof product.nutriscore_grade === 'string' ? product.nutriscore_grade.toLowerCase() : null
  return {
    nome: typeof product.product_name === 'string' ? product.product_name : null,
    nota: nota && /^[a-e]$/.test(nota) ? nota : null,
    nutrientes,
    urlFonte: `https://world.openfoodfacts.org/product/${ean}`,
  }
}
