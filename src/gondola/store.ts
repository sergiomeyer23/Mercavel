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
  atualizarItensDaListaNoStore(obterEstadoCliente().listaAtivaId, mudar)
}

/** Muda os itens de uma lista específica sem trocar qual é a ativa. */
export function atualizarItensDaListaNoStore(
  listaId: string,
  mudar: (atual: ItemListaGenerica[]) => ItemListaGenerica[],
): void {
  const atual = obterEstadoCliente()
  const agora = new Date().toISOString()
  const proximasListas = atual.listas.map((l) =>
    l.id === listaId
      ? { ...l, itens: mudar(l.itens).slice(0, LIMITES_COMPRA.maxItens), atualizadaEm: agora }
      : l,
  )
  salvarColecaoListas({ listaAtivaId: atual.listaAtivaId, listas: proximasListas })
  cache = montarEstado(proximasListas, atual.listaAtivaId, atual.historico, atual.qtdPendentes)
  notificar()
}

export const ID_LISTA_MAVI = 'lista-mavi'

const PREFIXO_ITEM_MAVI = 'mavi-'

interface OpcoesSincronizarMavi {
  /** A pessoa mexeu na lista pela Mavi: ela passa a ser a lista atual do site. */
  tornarAtual?: boolean
}

/** Linha de outra conversa: com o prefixo da Mavi, a próxima resposta a apagaria como removida. */
function soltarDaConversa(item: ItemListaGenerica): ItemListaGenerica {
  return item.id.startsWith(PREFIXO_ITEM_MAVI) ? { ...item, id: `trazido-${item.id}` } : item
}

// A Mavi monta a lista de compras do cliente: os itens dela vivem numa lista
// própria da gôndola ("Lista da Mavi"), sem preço, para a pessoa abrir em
// /lista, marcar o que pegou e comparar quando quiser. Não apaga as outras
// listas; preserva "pego" e preço de gôndola já marcados para o mesmo item e
// o que entrou nela por fora da conversa ("+ comparar" ou /lista).
export function sincronizarListaMaviNoStore(
  itensNovos: ItemListaGenerica[],
  { tornarAtual = false }: OpcoesSincronizarMavi = {},
): boolean {
  const atual = obterEstadoCliente()
  const agora = new Date().toISOString()
  const existente = atual.listas.find((l) => l.id === ID_LISTA_MAVI)
  if (!existente && atual.listas.length >= LIMITES_COMPRA.maxListas) return false
  const anteriores = new Map((existente?.itens ?? []).map((item) => [item.id, item]))
  const daMavi = itensNovos.map((item) => {
    const anterior = anteriores.get(item.id)
    return anterior
      ? { ...item, pego: anterior.pego, precoGondola: anterior.precoGondola, modoPreco: anterior.modoPreco }
      : item
  })
  const avulsos = (existente?.itens ?? []).filter((item) => !item.id.startsWith(PREFIXO_ITEM_MAVI))
  // Quem estava em outra lista e pediu item à Mavi está continuando aquela lista: os pendentes vêm
  // junto (a original fica intacta), senão o contador cairia ao acrescentar um item.
  const trazidos =
    tornarAtual && atual.listaAtivaId !== ID_LISTA_MAVI
      ? atual.itens.filter((item) => !item.pego && !anteriores.has(item.id)).map(soltarDaConversa)
      : []
  const itens = [...trazidos, ...avulsos, ...daMavi].slice(0, LIMITES_COMPRA.maxItens)
  // Só abrir o painel não pode trocar a lista da pessoa, a não ser que a atual esteja vazia.
  const listaAtivaId = tornarAtual || atual.itens.length === 0 ? ID_LISTA_MAVI : atual.listaAtivaId
  const listaMavi: ListaSalva = existente
    ? { ...existente, nome: 'Lista da Mavi', itens, atualizadaEm: agora }
    : { id: ID_LISTA_MAVI, nome: 'Lista da Mavi', criadaEm: agora, atualizadaEm: agora, itens }
  const proximasListas = existente
    ? atual.listas.map((l) => (l.id === ID_LISTA_MAVI ? listaMavi : l))
    : [...atual.listas, listaMavi]
  salvarColecaoListas({ listaAtivaId, listas: proximasListas })
  cache = montarEstado(proximasListas, listaAtivaId, atual.historico, atual.qtdPendentes)
  notificar()
  return true
}

/** "Começar do zero": a Lista da Mavi fica vazia e vira a atual; as outras listas não são tocadas. */
export function esvaziarListaMaviNoStore(): void {
  const atual = obterEstadoCliente()
  const agora = new Date().toISOString()
  const proximasListas = atual.listas.map((l) =>
    l.id === ID_LISTA_MAVI ? { ...l, itens: [], atualizadaEm: agora } : l,
  )
  if (!proximasListas.some((l) => l.id === ID_LISTA_MAVI)) {
    if (proximasListas.length >= LIMITES_COMPRA.maxListas) return
    proximasListas.push({
      id: ID_LISTA_MAVI,
      nome: 'Lista da Mavi',
      criadaEm: agora,
      atualizadaEm: agora,
      itens: [],
    })
  }
  salvarColecaoListas({ listaAtivaId: ID_LISTA_MAVI, listas: proximasListas })
  cache = montarEstado(proximasListas, ID_LISTA_MAVI, atual.historico, atual.qtdPendentes)
  notificar()
}

export function selecionarListaNoStore(listaId: string) {
  const atual = obterEstadoCliente()
  if (!atual.listas.some((l) => l.id === listaId)) return
  const agora = new Date().toISOString()
  const proximasListas = atual.listas.map((l) => (l.id === listaId ? { ...l, atualizadaEm: agora } : l))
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
  const proximas = atual.listas.map((l) => (l.id === listaId ? { ...l, nome, atualizadaEm: agora } : l))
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
