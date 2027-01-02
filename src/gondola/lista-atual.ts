'use client'

// Fonte única do contador do site: N = linhas não pegas da lista ativa da gôndola.
// Cabeçalho, selo da Mavi, "Continuar lista", painel e cupom leem daqui, e só daqui.

import { useMemo, useSyncExternalStore } from 'react'
import { assinarEstadoGondola, obterEstadoCliente, obterEstadoServidor } from './store'
import type { ItemListaGenerica } from './tipos'

export interface ListaAtual {
  listaId: string
  pendentes: ItemListaGenerica[]
}

export function itensPendentes(itens: readonly ItemListaGenerica[]): ItemListaGenerica[] {
  return itens.filter((item) => !item.pego)
}

/** Leitura pontual, para eventos; componente usa `useListaAtual`. */
export function contarPendentesAgora(): number {
  return itensPendentes(obterEstadoCliente().itens).length
}

export function useListaAtual(): ListaAtual {
  const { itens, listaAtivaId } = useSyncExternalStore(
    assinarEstadoGondola,
    obterEstadoCliente,
    obterEstadoServidor,
  )
  return useMemo(() => ({ listaId: listaAtivaId, pendentes: itensPendentes(itens) }), [itens, listaAtivaId])
}
