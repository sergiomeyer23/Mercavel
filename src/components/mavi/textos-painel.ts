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

/** "Começar do zero" em /lista: tira o que a conversa pôs e diz o que ficou. */
export function textoRecomecoNaLista(restantes: number): string {
  if (restantes === 0) return SAUDACAO_LISTA_VAZIA
  const ficaram = restantes === 1 ? 'Ficou 1 item seu' : `Ficaram ${restantes} itens seus`
  return `Tirei o que eu tinha colocado. ${ficaram} na lista. O que mais você precisa?`
}

export function tituloDoCupom(pendentes: number): string {
  return `Sua lista · ${contarItens(pendentes)}`
}

export function textoListaSalva(pendentes: number): string {
  return `Lista salva · ${contarItens(pendentes)}`
}

/** "3 pendentes" */
export function contarPendentes(pendentes: number): string {
  return `${pendentes} ${pendentes === 1 ? 'pendente' : 'pendentes'}`
}

/** "3 itens pendentes", para os rótulos lidos em voz alta. */
export function contarItensPendentes(pendentes: number): string {
  return pendentes === 1 ? '1 item pendente' : `${pendentes} itens pendentes`
}

export function textoContinuarLista(pendentes: number): string {
  return `Continuar lista: ${contarPendentes(pendentes)}`
}
