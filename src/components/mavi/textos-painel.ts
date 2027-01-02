// Textos exatos do layout aprovado (despacho de 01/01/2027). Todo N vem de useListaAtual.

export const SAUDACAO_LISTA_VAZIA = 'Oi! Me fala o que você precisa comprar que eu monto sua lista.'
export const PLACEHOLDER_CAMPO = 'Digite um item ou cole sua lista...'
export const SUGESTAO_LISTA_VAZIA = 'Arroz, feijão e leite'

export function contarItens(n: number): string {
  return n === 1 ? '1 item' : `${n} itens`
}

export function saudacaoDaMavi(pendentes: number): string {
  if (pendentes === 0) return SAUDACAO_LISTA_VAZIA
  const rotulo = pendentes === 1 ? '1 item pendente' : `${pendentes} itens pendentes`
  return `Oi! Você tem ${rotulo}. Quer continuar essa lista ou começar outra?`
}

export function tituloDoCupom(pendentes: number): string {
  return `Sua lista · ${contarItens(pendentes)}`
}

export function textoListaSalva(pendentes: number): string {
  return `Lista salva · ${contarItens(pendentes)}`
}

export function textoContinuarLista(pendentes: number): string {
  return `Continuar lista: ${pendentes} ${pendentes === 1 ? 'pendente' : 'pendentes'}`
}
