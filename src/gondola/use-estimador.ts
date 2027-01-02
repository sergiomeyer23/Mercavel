'use client'

// Carrega a fonte do preço estimado sob demanda e fora do caminho crítico: abrir, marcar, editar e
// adicionar nunca esperam por ela. Falhou ou está sem internet e sem cópia guardada: fica null e a
// linha mostra "—".

import { useEffect, useSyncExternalStore } from 'react'
import type { Estimador } from './estimativa'

let estimador: Estimador | null = null
let carregamento: Promise<void> | null = null
const ouvintes = new Set<() => void>()

function publicar(novo: Estimador): void {
  estimador = novo
  ouvintes.forEach((avisar) => avisar())
}

function assinar(avisar: () => void): () => void {
  ouvintes.add(avisar)
  return () => {
    ouvintes.delete(avisar)
  }
}

export function carregarEstimador(): Promise<void> {
  carregamento ??= Promise.all([import('../indice-busca'), import('./estimativa')])
    .then(async ([{ assinarAtualizacoesIndice, carregarIndiceBusca }, { criarEstimador }]) => {
      const { indice } = await carregarIndiceBusca()
      publicar(criarEstimador(indice))
      // A cópia guardada responde na hora; quando a rede traz outra base, os preços acompanham.
      let atual = indice
      assinarAtualizacoesIndice((estado) => {
        if (estado.indice === atual) return
        atual = estado.indice
        publicar(criarEstimador(estado.indice))
      })
    })
    .catch(() => {
      carregamento = null
    })
  return carregamento
}

/** `precisa` fica falso enquanto nada na tela depende de estimativa: aí nada é baixado. */
export function useEstimador(precisa: boolean, online: boolean | null): Estimador | null {
  useEffect(() => {
    if (!precisa || estimador) return
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(() => void carregarEstimador(), { timeout: 1500 })
      return () => window.cancelIdleCallback(id)
    }
    const id = window.setTimeout(() => void carregarEstimador(), 200)
    return () => window.clearTimeout(id)
  }, [precisa, online])

  return useSyncExternalStore(
    assinar,
    () => estimador,
    () => null,
  )
}
