// Store externo para `useSyncExternalStore`: lê `localStorage` no cliente sem
// chamar setState em useEffect (evita mismatch de hidratação SSR e atende react-hooks).

import {
  lerFilaSync,
  lerHistoricoCompras,
  lerListaAtiva,
  salvarHistoricoCompras,
  salvarListaAtiva,
} from './armazenamento'
import type { CompraFechada, ItemListaGenerica } from './tipos'

export interface EstadoGondola {
  itens: ItemListaGenerica[]
  historico: CompraFechada[]
  qtdPendentes: number
}

const ESTADO_SERVIDOR: EstadoGondola = Object.freeze({
  itens: [],
  historico: [],
  qtdPendentes: 0,
})

let cache: EstadoGondola | null = null
const ouvintes = new Set<() => void>()

function notificar() {
  ouvintes.forEach((fn) => fn())
}

export function obterEstadoServidor(): EstadoGondola {
  return ESTADO_SERVIDOR
}

export function obterEstadoCliente(): EstadoGondola {
  if (cache === null) {
    cache = {
      itens: lerListaAtiva(),
      historico: lerHistoricoCompras(),
      qtdPendentes: lerFilaSync().length,
    }
  }
  return cache
}

export function assinarEstadoGondola(cb: () => void): () => void {
  ouvintes.add(cb)
  return () => {
    ouvintes.delete(cb)
  }
}

export function atualizarListaNoStore(mudar: (atual: ItemListaGenerica[]) => ItemListaGenerica[]) {
  const atual = obterEstadoCliente()
  const proximos = mudar(atual.itens)
  salvarListaAtiva(proximos)
  cache = { ...atual, itens: proximos }
  notificar()
}

export function atualizarHistoricoNoStore(mudar: (atual: CompraFechada[]) => CompraFechada[]) {
  const atual = obterEstadoCliente()
  const proximo = mudar(atual.historico)
  salvarHistoricoCompras(proximo)
  cache = { ...atual, historico: proximo, qtdPendentes: lerFilaSync().length }
  notificar()
}

export function recarregarEstadoDoStorage() {
  cache = {
    itens: lerListaAtiva(),
    historico: lerHistoricoCompras(),
    qtdPendentes: lerFilaSync().length,
  }
  notificar()
}
