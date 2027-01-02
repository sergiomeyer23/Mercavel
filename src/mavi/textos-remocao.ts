import { juntar } from './textos-sem-preco'

// O que dizer quando a pessoa pede para tirar um item. Uma fonte só para o fluxo de
// uma ação (remocao.ts) e para o plano (executor-edicao.ts): sempre cita o item, e o
// aviso separa "não está na lista" de "há mais de um parecido".

export const AVISO_REMOCAO_NAO_ENCONTRADA = 'remocao_nao_encontrada'
export const AVISO_REMOCAO_AMBIGUA = 'remocao_ambigua'

export const textoDoItemTirado = (nomes: string[]): string => `Tirei ${juntar(nomes, 'e')}.`

export function textoDoItemAusente(nomes: string[], listaVazia: boolean): string {
  const citados = juntar(nomes, 'nem')
  return listaVazia
    ? `Sua lista está vazia, então não tem ${citados} para tirar. Me diz os produtos que eu começo.`
    : `Não achei ${citados} na sua lista.`
}

export function textoDaRemocaoAmbigua(nome: string, candidatos: string[]): string {
  const quais = candidatos.length > 0 ? `: ${juntar(candidatos, 'e')}` : ''
  return `Achei mais de um item parecido com ${nome}${quais}. Qual você quer tirar?`
}
