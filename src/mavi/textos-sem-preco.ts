import { SEM_PRECO_NOS_MERCADOS } from './produtos-canonicos'

// O que a Mavi diz do item que é produto de verdade, mas não está na coleta:
// confirma que entrou e avisa que falta o preço, sem estimar valor nenhum.

const SEM_PRECO = SEM_PRECO_NOS_MERCADOS.toLowerCase()

export const juntar = (partes: string[], ultimo: string): string =>
  partes.length < 2 ? partes.join('') : `${partes.slice(0, -1).join(', ')} ${ultimo} ${partes.at(-1)}`

export function textoDosSemPreco(nomes: string[]): string {
  if (nomes.length === 0) return ''
  return nomes.length === 1
    ? `${nomes[0]} está na lista, mas ${SEM_PRECO}, por isso fica fora do total.`
    : `${juntar(nomes, 'e')} estão na lista, mas ${SEM_PRECO}, por isso ficam fora do total.`
}

export function textoDoTotalSemPreco(nomes: string[]): string {
  return `Comparei o que tem preço. O total é parcial: ${textoDosSemPreco(nomes)}`
}

export function textoDaPerguntaSemPreco(nome: string): string {
  // "Banana (nanica/caturra)" vira "banana nanica", que a Mavi sabe ler de volta.
  const pedido = nome.replace(/ \(([^/)]+).*\)$/, ' $1').toLowerCase()
  return `${nome}: ${SEM_PRECO}, então não tenho valor para te passar. Se quiser pôr na lista assim mesmo, me diga “coloca ${pedido} na lista”.`
}
