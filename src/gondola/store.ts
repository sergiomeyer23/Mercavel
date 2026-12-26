// Store externo para `useSyncExternalStore`: lê `localStorage` no cliente sem
// chamar setState em useEffect (evita mismatch de hidratação SSR e atende react-hooks).

import {
  criarListaPadrao,
  gerarUuid,
  ID_LISTA_PADRAO,
  lerColecaoListas,
  lerFilaSync,
  lerHistoricoCompras,
  salvarColecaoListas,
  salvarHistoricoCompras,
} from './armazenamento'
import { LIMITES_COMPRA } from './tipos'
import type { CompraFechada, ItemListaGenerica, ListaSalva } from './tipos'
import type { ItemBackupImportavel } from './backup'

export interface EstadoGondola {
  listas: ListaSalva[]
  listaAtivaId: string
  /** Itens da lista ativa selecionada (atalho de leitura). */
  itens: ItemListaGenerica[]
  historico: CompraFechada[]
  qtdPendentes: number
}

const LISTA_SERVIDOR_PADRAO: ListaSalva = Object.freeze({
  id: ID_LISTA_PADRAO,
  nome: 'Supermercado',
  criadaEm: '2026-01-01T00:00:00.000Z',
  itens: [],
})

const ESTADO_SERVIDOR: EstadoGondola = Object.freeze({
  listas: [LISTA_SERVIDOR_PADRAO],
  listaAtivaId: ID_LISTA_PADRAO,
  itens: [],
  historico: [],
  qtdPendentes: 0,
})

let cache: EstadoGondola | null = null
const ouvintes = new Set<() => void>()

function notificar() {
  ouvintes.forEach((fn) => fn())
}

function montarEstado(
  listas: ListaSalva[],
  listaAtivaId: string,
  historico: CompraFechada[],
  qtdPendentes: number,
): EstadoGondola {
  const seguras = listas.length > 0 ? listas : [criarListaPadrao()]
  const ativa = seguras.find((l) => l.id === listaAtivaId) ?? seguras[0]
  return {
    listas: seguras,
    listaAtivaId: ativa.id,
    itens: ativa.itens,
    historico,
    qtdPendentes,
  }
}

export function obterEstadoServidor(): EstadoGondola {
  return ESTADO_SERVIDOR
}

export function obterEstadoCliente(): EstadoGondola {
  if (cache === null) {
    const colecao = lerColecaoListas()
    cache = montarEstado(colecao.listas, colecao.listaAtivaId, lerHistoricoCompras(), lerFilaSync().length)
  }
  return cache
}

let ouvintesJanelaAtivos = false

function aoMudarStorageOuFoco() {
  recarregarEstadoDoStorage()
}

export function assinarEstadoGondola(cb: () => void): () => void {
  ouvintes.add(cb)
  if (!ouvintesJanelaAtivos && typeof window !== 'undefined') {
    ouvintesJanelaAtivos = true
    window.addEventListener('storage', aoMudarStorageOuFoco)
    window.addEventListener('focus', aoMudarStorageOuFoco)
  }
  return () => {
    ouvintes.delete(cb)
    if (ouvintes.size === 0 && ouvintesJanelaAtivos && typeof window !== 'undefined') {
      ouvintesJanelaAtivos = false
      window.removeEventListener('storage', aoMudarStorageOuFoco)
      window.removeEventListener('focus', aoMudarStorageOuFoco)
    }
  }
}

export function atualizarListaNoStore(mudar: (atual: ItemListaGenerica[]) => ItemListaGenerica[]) {
  const atual = obterEstadoCliente()
  const proximosItens = mudar(atual.itens).slice(0, LIMITES_COMPRA.maxItens)
  const agora = new Date().toISOString()
  const proximasListas = atual.listas.map((l) =>
    l.id === atual.listaAtivaId ? { ...l, itens: proximosItens, atualizadaEm: agora } : l,
  )
  salvarColecaoListas({ listaAtivaId: atual.listaAtivaId, listas: proximasListas })
  cache = montarEstado(proximasListas, atual.listaAtivaId, atual.historico, atual.qtdPendentes)
  notificar()
}

export function selecionarListaNoStore(listaId: string) {
  const atual = obterEstadoCliente()
  if (!atual.listas.some((l) => l.id === listaId)) return
  const agora = new Date().toISOString()
  const proximasListas = atual.listas.map((l) =>
    l.id === listaId ? { ...l, atualizadaEm: agora } : l,
  )
  salvarColecaoListas({ listaAtivaId: listaId, listas: proximasListas })
  cache = montarEstado(proximasListas, listaId, atual.historico, atual.qtdPendentes)
  notificar()
}

export function criarListaNoStore(nomeBruto: string): ListaSalva | null {
  const atual = obterEstadoCliente()
  const nome = nomeBruto.trim().slice(0, LIMITES_COMPRA.maxNomeLista)
  if (!nome || atual.listas.length >= LIMITES_COMPRA.maxListas) return null
  const agora = new Date().toISOString()
  const nova: ListaSalva = {
    id: gerarUuid(),
    nome,
    criadaEm: agora,
    atualizadaEm: agora,
    itens: [],
  }
  const proximas = [...atual.listas, nova]
  salvarColecaoListas({ listaAtivaId: nova.id, listas: proximas })
  cache = montarEstado(proximas, nova.id, atual.historico, atual.qtdPendentes)
  notificar()
  return nova
}

export function importarListaBackupNoStore(
  nomeBruto: string,
  itensBackup: readonly ItemBackupImportavel[],
): ListaSalva | null {
  const atual = obterEstadoCliente()
  const nome = nomeBruto.trim().slice(0, LIMITES_COMPRA.maxNomeLista)
  if (!nome || itensBackup.length === 0 || atual.listas.length >= LIMITES_COMPRA.maxListas) {
    return null
  }
  const agora = new Date().toISOString()
  const itens: ItemListaGenerica[] = itensBackup.slice(0, LIMITES_COMPRA.maxItens).map((it) => ({
    id: gerarUuid(),
    nome: it.nome,
    quantidade: it.quantidade,
    unidade: it.unidade,
    setor: it.setor,
    pego: it.pego,
    precoGondola: it.precoGondola,
    modoPreco: it.modoPreco,
    ...(it.produtoId ? { produtoId: it.produtoId } : {}),
  }))
  const nova: ListaSalva = {
    id: gerarUuid(),
    nome,
    criadaEm: agora,
    atualizadaEm: agora,
    itens,
  }
  const proximas = [...atual.listas, nova]
  salvarColecaoListas({ listaAtivaId: nova.id, listas: proximas })
  cache = montarEstado(proximas, nova.id, atual.historico, atual.qtdPendentes)
  notificar()
  return nova
}

export function renomearListaNoStore(listaId: string, novoNomeBruto: string) {
  const atual = obterEstadoCliente()
  const nome = novoNomeBruto.trim().slice(0, LIMITES_COMPRA.maxNomeLista)
  if (!nome) return
  const agora = new Date().toISOString()
  const proximas = atual.listas.map((l) =>
    l.id === listaId ? { ...l, nome, atualizadaEm: agora } : l,
  )
  salvarColecaoListas({ listaAtivaId: atual.listaAtivaId, listas: proximas })
  cache = montarEstado(proximas, atual.listaAtivaId, atual.historico, atual.qtdPendentes)
  notificar()
}

export function excluirListaNoStore(listaId: string) {
  const atual = obterEstadoCliente()
  if (atual.listas.length <= 1) return
  const proximas = atual.listas.filter((l) => l.id !== listaId)
  const proximaAtivaId = atual.listaAtivaId === listaId ? proximas[0].id : atual.listaAtivaId
  salvarColecaoListas({ listaAtivaId: proximaAtivaId, listas: proximas })
  cache = montarEstado(proximas, proximaAtivaId, atual.historico, atual.qtdPendentes)
  notificar()
}

export function atualizarHistoricoNoStore(mudar: (atual: CompraFechada[]) => CompraFechada[]) {
  const atual = obterEstadoCliente()
  const proximo = mudar(atual.historico)
  salvarHistoricoCompras(proximo)
  cache = montarEstado(atual.listas, atual.listaAtivaId, proximo, lerFilaSync().length)
  notificar()
}

export function recarregarEstadoDoStorage() {
  const colecao = lerColecaoListas()
  cache = montarEstado(colecao.listas, colecao.listaAtivaId, lerHistoricoCompras(), lerFilaSync().length)
  notificar()
}
