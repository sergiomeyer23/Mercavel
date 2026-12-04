import { mediaValores } from './calculos'

// matemática da precificação para lojistas (módulos 1 e 2)
// só contas puras: nada aqui guarda ou envia custo/margem de ninguém.
// percentuais em fração (8% = 0.08), valores em reais.

export type Percentuais = {
  impostos: number
  despesas: number
  lucro: number
}

const centavos = (v: number) => Math.round(v * 100) / 100

// markup divisor: preço = custo / (1 - impostos - despesas - lucro)
// a decomposição usa o preço já arredondado e o lucro fecha a conta,
// pra que custo + impostos + despesas + lucro dê exatamente o preço
export function precoSugerido(custo: number, p: Percentuais) {
  if (!(custo > 0)) throw new Error('custo precisa ser maior que zero')
  for (const v of [p.impostos, p.despesas, p.lucro]) {
    if (!(v >= 0)) throw new Error('percentuais não podem ser negativos')
  }
  const divisor = 1 - p.impostos - p.despesas - p.lucro
  if (divisor <= 0) throw new Error('impostos + despesas + lucro precisam somar menos de 100%')

  const preco = centavos(custo / divisor)
  const impostos = centavos(preco * p.impostos)
  const despesas = centavos(preco * p.despesas)
  const lucro = centavos(preco - custo - impostos - despesas)
  return { preco, custo, impostos, despesas, lucro }
}

export type Alerta = 'abaixo_do_custo' | 'margem_baixa'

// margem líquida = o que sobra do preço depois do custo, dos impostos e das despesas
export function margemLiquida(precoVenda: number, custo: number, impostos: number, despesas: number) {
  if (!(precoVenda > 0)) throw new Error('preço de venda precisa ser maior que zero')
  return (precoVenda - custo - precoVenda * impostos - precoVenda * despesas) / precoVenda
}

export function alertaDeMargem(
  precoVenda: number,
  custo: number,
  impostos: number,
  despesas: number,
  margemMinima: number,
): Alerta | null {
  if (precoVenda < custo) return 'abaixo_do_custo'
  if (margemLiquida(precoVenda, custo, impostos, despesas) < margemMinima) return 'margem_baixa'
  return null
}

export type Posicao = 'abaixo' | 'na_media' | 'acima'

// compara com os preços da região (base Mercavel); null se não há preço pra comparar
export function posicionamento(preco: number, precosDaRegiao: number[]) {
  const media = mediaValores(precosDaRegiao)
  if (media === null) return null
  const menor = Math.min(...precosDaRegiao)
  const diferenca = centavos(preco - media)
  const posicao: Posicao = diferenca < 0 ? 'abaixo' : diferenca > 0 ? 'acima' : 'na_media'
  return { media: centavos(media), menor, posicao, diferenca }
}

export type Faixa = { min: number; max: number }

export type PremissasConcorrente = {
  impostos: Faixa
  despesas: Faixa
  margem: Faixa
}

// módulo 2: faixa de custo provável do concorrente, invertendo o markup divisor
// custo = preço * (1 - impostos - despesas - margem)
// é uma estimativa: o custo real e o regime tributário do concorrente são desconhecidos,
// e o resultado só vale tanto quanto as premissas informadas
export function faixaDeCustoConcorrente(precoPrateleira: number, premissas: PremissasConcorrente): Faixa {
  if (!(precoPrateleira > 0)) throw new Error('preço de prateleira precisa ser maior que zero')
  for (const f of [premissas.impostos, premissas.despesas, premissas.margem]) {
    if (!(f.min >= 0) || !(f.max >= f.min)) throw new Error('cada faixa precisa ter 0 <= min <= max')
  }
  const somaMax = premissas.impostos.max + premissas.despesas.max + premissas.margem.max
  if (somaMax >= 1) throw new Error('as premissas máximas precisam somar menos de 100%')
  const somaMin = premissas.impostos.min + premissas.despesas.min + premissas.margem.min
  return {
    min: centavos(precoPrateleira * (1 - somaMax)),
    max: centavos(precoPrateleira * (1 - somaMin)),
  }
}

export const AVISO_ESTIMATIVA =
  'Estimativa por faixa. O custo real e o regime tributário do concorrente são desconhecidos.'
