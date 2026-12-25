// Persistência local-first com versionamento de schema (`kleppmann-ddia`, cap. 4 e 10).
// Tudo fica salvo no aparelho do usuário sem login; leituras toleram JSON corrompido
// ou armazenamento indisponível sem quebrar a tela dentro do supermercado.

import { arredondarCentavos, limparQuantidade } from './calculos'
import { LIMITES_COMPRA } from './tipos'
import type { CompraFechada, ItemCompraFechada, ItemListaGenerica, ModoPrecoItem, StatusSyncCompra } from './tipos'

export const SCHEMA_VERSION = 1

export const CHAVE_LISTA_ATIVA = 'mercavel:lista-generica:v1'
export const CHAVE_HISTORICO = 'mercavel:compras-historico:v1'
export const CHAVE_FILA_SYNC = 'mercavel:compras-pendentes-sync:v1'
export const CHAVE_ID_ANONIMO = 'mercavel:id-anonimo:v1'

export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

interface Envelope<T> {
  schemaVersion: number
  dados: T
}

function storagePadrao(): StorageLike | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
  } catch {
    return null
  }
}

export function gerarUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Fallback RFC 4122 v4 para ambientes sem crypto.randomUUID
  const hex = '0123456789abcdef'
  let out = ''
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-'
    else if (i === 14) out += '4'
    else if (i === 19) out += hex[(Math.floor(Math.random() * 16) & 0x3) | 0x8]
    else out += hex[Math.floor(Math.random() * 16)]
  }
  return out
}

function lerJsonSeguro(chave: string, storage: StorageLike | null): unknown {
  if (!storage) return null
  try {
    const bruto = storage.getItem(chave)
    if (!bruto) return null
    const parsed: unknown = JSON.parse(bruto)
    if (parsed && typeof parsed === 'object' && 'dados' in parsed) {
      return (parsed as Envelope<unknown>).dados
    }
    return parsed
  } catch {
    return null
  }
}

function gravarEnvelope<T>(chave: string, dados: T, storage: StorageLike | null): boolean {
  if (!storage) return false
  try {
    const env: Envelope<T> = { schemaVersion: SCHEMA_VERSION, dados }
    storage.setItem(chave, JSON.stringify(env))
    return true
  } catch {
    return false
  }
}

function sanitizarModo(valor: unknown): ModoPrecoItem {
  return valor === 'total' ? 'total' : 'unitario'
}

function sanitizarPrecoNullable(valor: unknown): number | null {
  if (typeof valor !== 'number' || !Number.isFinite(valor) || valor < 0 || valor > LIMITES_COMPRA.maxPreco) {
    return null
  }
  return arredondarCentavos(valor)
}

export function sanitizarItemLista(raw: unknown): ItemListaGenerica | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id.trim()) return null
  if (typeof r.nome !== 'string' || !r.nome.trim()) return null
  const quantidade = typeof r.quantidade === 'number' ? limparQuantidade(r.quantidade) : 1
  const precoAnterior = sanitizarPrecoNullable(r.precoAnterior)
  return {
    id: r.id.trim(),
    nome: r.nome.trim().slice(0, LIMITES_COMPRA.maxNomeItem),
    quantidade,
    pego: Boolean(r.pego),
    precoGondola: sanitizarPrecoNullable(r.precoGondola),
    modoPreco: sanitizarModo(r.modoPreco),
    ...(precoAnterior !== null ? { precoAnterior } : {}),
  }
}

function sanitizarItemFechado(raw: unknown): ItemCompraFechada | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.nomeItem !== 'string' || !r.nomeItem.trim()) return null
  const quantidade = typeof r.quantidade === 'number' ? limparQuantidade(r.quantidade) : 1
  const subtotalGondola =
    typeof r.subtotalGondola === 'number' && Number.isFinite(r.subtotalGondola) && r.subtotalGondola >= 0
      ? arredondarCentavos(r.subtotalGondola)
      : 0
  const subtotalCaixa =
    typeof r.subtotalCaixa === 'number' && Number.isFinite(r.subtotalCaixa) && r.subtotalCaixa >= 0
      ? arredondarCentavos(r.subtotalCaixa)
      : subtotalGondola
  const divergenciaValor =
    typeof r.divergenciaValor === 'number' && Number.isFinite(r.divergenciaValor)
      ? arredondarCentavos(r.divergenciaValor)
      : arredondarCentavos(subtotalCaixa - subtotalGondola)
  return {
    nomeItem: r.nomeItem.trim().slice(0, LIMITES_COMPRA.maxNomeItem),
    quantidade,
    modoPreco: sanitizarModo(r.modoPreco),
    precoGondola: sanitizarPrecoNullable(r.precoGondola),
    precoCaixa: sanitizarPrecoNullable(r.precoCaixa),
    subtotalGondola,
    subtotalCaixa,
    divergente: Boolean(r.divergente),
    divergenciaValor,
  }
}

const STATUS_SYNC_VALIDOS: readonly StatusSyncCompra[] = ['sincronizada', 'pendente', 'local']

export function sanitizarCompraFechada(raw: unknown): CompraFechada | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.clientUuid !== 'string' || !r.clientUuid.trim()) return null
  if (typeof r.mercadoNome !== 'string' || !r.mercadoNome.trim()) return null
  if (typeof r.fechadaEm !== 'string' || Number.isNaN(Date.parse(r.fechadaEm))) return null
  if (!Array.isArray(r.itens)) return null
  const itens = r.itens.map(sanitizarItemFechado).filter((x): x is ItemCompraFechada => x !== null)
  if (itens.length === 0) return null

  const totalGondola =
    typeof r.totalGondola === 'number' && Number.isFinite(r.totalGondola) && r.totalGondola >= 0
      ? arredondarCentavos(r.totalGondola)
      : arredondarCentavos(itens.reduce((s, i) => s + i.subtotalGondola, 0))
  const totalCaixaInformado =
    typeof r.totalCaixaInformado === 'number' && Number.isFinite(r.totalCaixaInformado) && r.totalCaixaInformado >= 0
      ? arredondarCentavos(r.totalCaixaInformado)
      : null
  const totalCaixa =
    typeof r.totalCaixa === 'number' && Number.isFinite(r.totalCaixa) && r.totalCaixa >= 0
      ? arredondarCentavos(r.totalCaixa)
      : totalCaixaInformado ?? arredondarCentavos(itens.reduce((s, i) => s + i.subtotalCaixa, 0))
  const divergenciaItens =
    typeof r.divergenciaItens === 'number' && Number.isFinite(r.divergenciaItens)
      ? arredondarCentavos(r.divergenciaItens)
      : arredondarCentavos(itens.reduce((s, i) => s + i.divergenciaValor, 0))
  const divergenciaTotal =
    typeof r.divergenciaTotal === 'number' && Number.isFinite(r.divergenciaTotal)
      ? arredondarCentavos(r.divergenciaTotal)
      : arredondarCentavos(totalCaixa - totalGondola)
  const statusSync = STATUS_SYNC_VALIDOS.includes(r.statusSync as StatusSyncCompra)
    ? (r.statusSync as StatusSyncCompra)
    : 'pendente'

  return {
    clientUuid: r.clientUuid.trim(),
    idAnonimo: typeof r.idAnonimo === 'string' && r.idAnonimo.trim() ? r.idAnonimo.trim() : 'anonimo',
    mercadoSlug: typeof r.mercadoSlug === 'string' && r.mercadoSlug.trim() ? r.mercadoSlug.trim() : null,
    mercadoNome: r.mercadoNome.trim().slice(0, LIMITES_COMPRA.maxMercadoNome),
    itens,
    totalGondola,
    totalCaixaInformado,
    totalCaixa,
    divergenciaItens,
    divergenciaTotal,
    qtdItens: itens.length,
    qtdDivergentes: itens.filter((i) => i.divergente).length,
    fechadaEm: r.fechadaEm,
    statusSync,
  }
}

export function obterIdAnonimo(storage: StorageLike | null = storagePadrao()): string {
  if (!storage) return gerarUuid()
  try {
    const salvo = storage.getItem(CHAVE_ID_ANONIMO)
    if (salvo && salvo.trim()) return salvo.trim()
    const novo = gerarUuid()
    storage.setItem(CHAVE_ID_ANONIMO, novo)
    return novo
  } catch {
    return gerarUuid()
  }
}

export function lerListaAtiva(storage: StorageLike | null = storagePadrao()): ItemListaGenerica[] {
  const dados = lerJsonSeguro(CHAVE_LISTA_ATIVA, storage)
  if (!Array.isArray(dados)) return []
  const vistos = new Set<string>()
  const lista: ItemListaGenerica[] = []
  for (const bruto of dados) {
    const item = sanitizarItemLista(bruto)
    if (item && !vistos.has(item.id)) {
      vistos.add(item.id)
      lista.push(item)
    }
  }
  return lista.slice(0, LIMITES_COMPRA.maxItens)
}

export function salvarListaAtiva(itens: readonly ItemListaGenerica[], storage: StorageLike | null = storagePadrao()): boolean {
  return gravarEnvelope(CHAVE_LISTA_ATIVA, itens.slice(0, LIMITES_COMPRA.maxItens), storage)
}

export function lerHistoricoCompras(storage: StorageLike | null = storagePadrao()): CompraFechada[] {
  const dados = lerJsonSeguro(CHAVE_HISTORICO, storage)
  if (!Array.isArray(dados)) return []
  const vistos = new Set<string>()
  const lista: CompraFechada[] = []
  for (const bruto of dados) {
    const compra = sanitizarCompraFechada(bruto)
    if (compra && !vistos.has(compra.clientUuid)) {
      vistos.add(compra.clientUuid)
      lista.push(compra)
    }
  }
  return lista
}

export function salvarHistoricoCompras(
  compras: readonly CompraFechada[],
  storage: StorageLike | null = storagePadrao(),
): boolean {
  return gravarEnvelope(CHAVE_HISTORICO, [...compras], storage)
}

/** Grava no topo do histórico de forma idempotente (por `clientUuid`). */
export function registrarCompraNoHistorico(
  compra: CompraFechada,
  storage: StorageLike | null = storagePadrao(),
): CompraFechada[] {
  const atual = lerHistoricoCompras(storage)
  const existe = atual.some((c) => c.clientUuid === compra.clientUuid)
  const proximo = existe
    ? atual.map((c) => (c.clientUuid === compra.clientUuid ? compra : c))
    : [compra, ...atual]
  salvarHistoricoCompras(proximo, storage)
  return proximo
}

export function atualizarStatusSyncNoHistorico(
  clientUuid: string,
  statusSync: StatusSyncCompra,
  storage: StorageLike | null = storagePadrao(),
): CompraFechada[] {
  const atual = lerHistoricoCompras(storage)
  const proximo = atual.map((c) => (c.clientUuid === clientUuid ? { ...c, statusSync } : c))
  salvarHistoricoCompras(proximo, storage)
  return proximo
}

export function lerFilaSync(storage: StorageLike | null = storagePadrao()): CompraFechada[] {
  const dados = lerJsonSeguro(CHAVE_FILA_SYNC, storage)
  if (!Array.isArray(dados)) return []
  const vistos = new Set<string>()
  const lista: CompraFechada[] = []
  for (const bruto of dados) {
    const compra = sanitizarCompraFechada(bruto)
    if (compra && !vistos.has(compra.clientUuid)) {
      vistos.add(compra.clientUuid)
      lista.push(compra)
    }
  }
  return lista
}

/** Enfileira para sincronização de forma idempotente: nunca duplica o mesmo `clientUuid`. */
export function enfileirarSync(
  compra: CompraFechada,
  storage: StorageLike | null = storagePadrao(),
): CompraFechada[] {
  const fila = lerFilaSync(storage)
  if (fila.some((c) => c.clientUuid === compra.clientUuid)) return fila
  const proxima = [...fila, compra]
  gravarEnvelope(CHAVE_FILA_SYNC, proxima, storage)
  return proxima
}

export function removerDaFilaSync(
  clientUuid: string,
  storage: StorageLike | null = storagePadrao(),
): CompraFechada[] {
  const proxima = lerFilaSync(storage).filter((c) => c.clientUuid !== clientUuid)
  gravarEnvelope(CHAVE_FILA_SYNC, proxima, storage)
  return proxima
}
