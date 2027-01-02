import type { ItemCesta } from '../../context/BasketContext'
import { ID_LISTA_MAVI } from '../../gondola/store'
import { CHAVE_ESPELHO_MAVI, CHAVE_ESTADO_MAVI } from '../../mavi/cliente'
import type { EstadoMavi } from '../../mavi/contratos'

export function novoId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `mavi-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function lerEspelho(): ItemCesta[] {
  try {
    const dados = JSON.parse(localStorage.getItem(CHAVE_ESPELHO_MAVI) ?? '[]') as unknown
    if (!Array.isArray(dados)) return []
    return dados.filter(
      (i): i is ItemCesta =>
        !!i && typeof i === 'object' && typeof i.productId === 'string' && typeof i.qtd === 'number',
    )
  } catch {
    return []
  }
}

export function gravarEspelho(espelho: ItemCesta[]): void {
  try {
    localStorage.setItem(CHAVE_ESPELHO_MAVI, JSON.stringify(espelho))
  } catch {
    // sem armazenamento, o espelho vale só nesta sessão
  }
}

/** Cada lista tem a própria conversa; a da Lista da Mavi mantém a chave de sempre. */
function chaveDoEstado(listaId: string): string {
  return listaId === ID_LISTA_MAVI ? CHAVE_ESTADO_MAVI : `${CHAVE_ESTADO_MAVI}:${listaId}`
}

export function lerTextoDoEstado(listaId: string): string | null {
  return localStorage.getItem(chaveDoEstado(listaId))
}

/** Devolve o texto gravado, para reconhecer depois se outro painel mudou o estado; null se não gravou. */
export function gravarEstado(estado: EstadoMavi, listaId: string): string | null {
  try {
    const texto = JSON.stringify(estado)
    localStorage.setItem(chaveDoEstado(listaId), texto)
    return texto
  } catch {
    return null
  }
}
