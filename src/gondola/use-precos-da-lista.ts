'use client'

import { useMemo } from 'react'
import type { Estimador, Estimativa } from './estimativa'
import { precoDaLinha } from './lista-mobile-regras'
import type { PrecoDaLinha } from './lista-mobile-regras'
import type { ItemListaGenerica } from './tipos'
import { useEstimador } from './use-estimador'

type PrecoDe = (item: ItemListaGenerica) => PrecoDaLinha

/** Só o que muda a estimativa: marcar como pego ou digitar preço não recalcula nada. */
function chaveDaEstimativa(item: ItemListaGenerica): string {
  return JSON.stringify([item.nome, item.quantidade, item.unidade, item.setor, item.produtoId])
}

/** Guarda o que já calculou: cada toque na lista redesenha só a linha que mudou. */
function criarPrecoDe(estimador: Estimador | null): PrecoDe {
  const estimativas = new Map<string, Estimativa | null>()
  const porItem = new WeakMap<ItemListaGenerica, PrecoDaLinha>()

  function estimar(item: ItemListaGenerica): Estimativa | null {
    if (!estimador || item.precoGondola !== null) return null
    const chave = chaveDaEstimativa(item)
    const pronta = estimativas.get(chave)
    if (pronta !== undefined) return pronta
    const nova = estimador.estimar(item)
    estimativas.set(chave, nova)
    return nova
  }

  return (item) => {
    const pronto = porItem.get(item)
    if (pronto) return pronto
    const preco = precoDaLinha(item, estimar(item))
    porItem.set(item, preco)
    return preco
  }
}

export interface PrecosDaLista {
  precoDe: PrecoDe
  estimador: Estimador | null
}

export function usePrecosDaLista(
  itens: readonly ItemListaGenerica[],
  online: boolean | null,
  adicionando: boolean,
): PrecosDaLista {
  const precisaDaFonte = adicionando || itens.some((item) => item.precoGondola === null)
  const estimador = useEstimador(precisaDaFonte, online)
  const precoDe = useMemo(() => criarPrecoDe(estimador), [estimador])
  return { precoDe, estimador }
}
