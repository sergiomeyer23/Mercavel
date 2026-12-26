// Persistência local-first com versionamento de schema (`kleppmann-ddia`, cap. 4 e 10).
// Tudo fica salvo no aparelho do usuário sem login; leituras toleram JSON corrompido
// ou armazenamento indisponível sem quebrar a tela dentro do supermercado.

import { arredondarCentavos, limparQuantidade } from './calculos'
import { SETORES_VALIDOS, sugerirSetor, UNIDADES_VALIDAS } from './setores'
import { LIMITES_COMPRA } from './tipos'
import type {
  ColecaoListas,
  CompraFechada,
  ItemCompraFechada,
  ItemListaGenerica,
  ListaSalva,
  ModoPrecoItem,
  SetorMercadoId,
  StatusSyncCompra,
  UnidadeItem,
} from './tipos'

export const SCHEMA_VERSION = 1
export const SCHEMA_VERSION_LISTAS = 2

export const CHAVE_LISTA_ATIVA = 'mercavel:lista-generica:v1'
export const CHAVE_LISTAS_V2 = 'mercavel:listas-genericas:v2'
export const CHAVE_HISTORICO = 'mercavel:compras-historico:v1'
export const CHAVE_FILA_SYNC = 'mercavel:compras-pendentes-sync:v1'
export const CHAVE_ID_ANONIMO = 'mercavel:id-anonimo:v1'
export const ID_LISTA_PADRAO = 'supermercado'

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

function lerJsonBruto(chave: string, storage: StorageLike | null): unknown {
  if (!storage) return null
  try {
    const bruto = storage.getItem(chave)
    return bruto ? JSON.parse(bruto) : null
  } catch {
    return null
  }
}

function lerJsonSeguro(chave: string, storage: StorageLike | null): unknown {
  const parsed = lerJsonBruto(chave, storage)
  return parsed && typeof parsed === 'object' && 'dados' in parsed ? parsed.dados : parsed
}

function registroBruto(valor: unknown): Record<string, unknown> {
  return valor && typeof valor === 'object' && !Array.isArray(valor) ? valor as Record<string, unknown> : {}
}

function versaoPosterior(envelope: Record<string, unknown>): boolean {
  return typeof envelope.schemaVersion === 'number' && envelope.schemaVersion > SCHEMA_VERSION_LISTAS
}

export function colecaoDeVersaoFutura(storage: StorageLike | null = storagePadrao()): boolean {
  return versaoPosterior(registroBruto(lerJsonBruto(CHAVE_LISTAS_V2, storage)))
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

function sanitizarUnidade(valor: unknown): UnidadeItem | undefined {
  if (typeof valor === 'string' && UNIDADES_VALIDAS.has(valor)) {
    return valor as UnidadeItem
  }
  return undefined
}

function sanitizarSetor(valor: unknown): SetorMercadoId | undefined {
  if (typeof valor === 'string' && SETORES_VALIDOS.has(valor)) {
    return valor as SetorMercadoId
  }
  return undefined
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
  const unidade = sanitizarUnidade(r.unidade)
  const setor = sanitizarSetor(r.setor)
  const produtoId =
    typeof r.produtoId === 'string' && r.produtoId.trim()
      ? r.produtoId.trim().slice(0, LIMITES_COMPRA.maxNomeItem)
      : undefined
  return {
    id: r.id.trim(),
    nome: r.nome.trim().slice(0, LIMITES_COMPRA.maxNomeItem),
    quantidade,
    ...(unidade ? { unidade } : {}),
    ...(setor ? { setor } : {}),
    pego: Boolean(r.pego),
    precoGondola: sanitizarPrecoNullable(r.precoGondola),
    modoPreco: sanitizarModo(r.modoPreco),
    ...(precoAnterior !== null ? { precoAnterior } : {}),
    ...(produtoId ? { produtoId } : {}),
  }
}

function sanitizarItemFechado(raw: unknown): ItemCompraFechada | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.nomeItem !== 'string' || !r.nomeItem.trim()) return null
  const quantidade = typeof r.quantidade === 'number' ? limparQuantidade(r.quantidade) : 1
  const unidade = sanitizarUnidade(r.unidade)
  const setor = sanitizarSetor(r.setor)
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
    ...(unidade ? { unidade } : {}),
    ...(setor ? { setor } : {}),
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

export function criarListaPadrao(itens: ItemListaGenerica[] = []): ListaSalva {
  return {
    id: ID_LISTA_PADRAO,
    nome: 'Supermercado',
    criadaEm: new Date().toISOString(),
    itens,
  }
}

function sanitizarListaSalva(raw: unknown): ListaSalva | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (typeof r.id !== 'string' || !r.id.trim()) return null
  if (typeof r.nome !== 'string' || !r.nome.trim()) return null
  const itensBrutos = Array.isArray(r.itens) ? r.itens : []
  const vistos = new Set<string>()
  const itens: ItemListaGenerica[] = []
  const nome = r.nome.trim().slice(0, LIMITES_COMPRA.maxNomeLista)
  for (const bruto of itensBrutos) {
    const item = sanitizarItemLista(bruto)
    if (item && !vistos.has(item.id)) {
      vistos.add(item.id)
      itens.push({
        ...item,
        unidade: item.unidade ?? 'un',
        setor: item.setor ?? sugerirSetor(item.nome, nome),
      })
    }
  }
  const criadaEm =
    typeof r.criadaEm === 'string' && !Number.isNaN(Date.parse(r.criadaEm))
      ? r.criadaEm
      : new Date().toISOString()
  const atualizadaEm =
    typeof r.atualizadaEm === 'string' && !Number.isNaN(Date.parse(r.atualizadaEm))
      ? r.atualizadaEm
      : undefined
  return {
    id: r.id.trim(),
    nome,
    criadaEm,
    ...(atualizadaEm ? { atualizadaEm } : {}),
    itens: itens.slice(0, LIMITES_COMPRA.maxItens),
  }
}

/**
 * Lê a coleção de múltiplas listas (v2). Se ainda não existir v2, migra automaticamente
 * qualquer item salvo na chave legada v1 para a lista padrão "Supermercado" sem perda de dados.
 */
export function lerColecaoListas(storage: StorageLike | null = storagePadrao()): ColecaoListas {
  const dados = lerJsonSeguro(CHAVE_LISTAS_V2, storage)
  if (dados && typeof dados === 'object' && Array.isArray((dados as Record<string, unknown>).listas)) {
    const d = dados as Record<string, unknown>
    const vistos = new Set<string>()
    const listas: ListaSalva[] = []
    for (const bruto of d.listas as unknown[]) {
      const lista = sanitizarListaSalva(bruto)
      if (lista && !vistos.has(lista.id)) {
        vistos.add(lista.id)
        listas.push(lista)
      }
    }
    if (listas.length > 0) {
      const listasLimitadas = listas.slice(0, LIMITES_COMPRA.maxListas)
      const ativa =
        typeof d.listaAtivaId === 'string' && listasLimitadas.some((l) => l.id === d.listaAtivaId)
          ? d.listaAtivaId
          : listasLimitadas[0].id
      return { listaAtivaId: ativa, listas: listasLimitadas }
    }
  }

  // Migração automática transparente da v1 (lista única) -> v2 (múltiplas listas)
  const itensV1 = lerListaAtiva(storage).map((item) => ({
    ...item,
    unidade: item.unidade ?? 'un',
    setor: item.setor ?? sugerirSetor(item.nome, 'Supermercado'),
  }))
  const padrao = criarListaPadrao(itensV1)
  return { listaAtivaId: padrao.id, listas: [padrao] }
}

export function salvarColecaoListas(
  colecao: ColecaoListas,
  storage: StorageLike | null = storagePadrao(),
): boolean {
  if (!storage) return false
  const anterior = registroBruto(lerJsonBruto(CHAVE_LISTAS_V2, storage))
  if (versaoPosterior(anterior)) return false
  const listasSeguras =
    colecao.listas.length > 0 ? colecao.listas.slice(0, LIMITES_COMPRA.maxListas) : [criarListaPadrao()]
  const listaAtivaId = listasSeguras.some((l) => l.id === colecao.listaAtivaId)
    ? colecao.listaAtivaId
    : listasSeguras[0].id
  const ativa = listasSeguras.find((l) => l.id === listaAtivaId) ?? listasSeguras[0]

  // Mantém a chave v1 espelhada com a lista ativa para compatibilidade regressiva
  salvarListaAtiva(ativa.itens, storage)
  try {
    const dadosAnteriores = registroBruto('dados' in anterior ? anterior.dados : anterior)
    const listasPorId = registrosPorId(dadosAnteriores.listas)
    const listas = listasSeguras.map((lista) => {
      const listaAnterior = listasPorId.get(lista.id)
      const itensPorId = registrosPorId(listaAnterior?.itens)
      const itens = lista.itens.map((item) => ({
        ...itensPorId.get(item.id),
        // Campos opcionais conhecidos podem ter sido removidos pela edição.
        precoAnterior: undefined,
        produtoId: undefined,
        unidade: undefined,
        setor: undefined,
        ...item,
      }))
      return { ...listaAnterior, ...lista, itens }
    })
    const env: Envelope<ColecaoListas> = {
      ...('dados' in anterior ? anterior : {}),
      schemaVersion: SCHEMA_VERSION_LISTAS,
      dados: { ...dadosAnteriores, listaAtivaId, listas },
    }
    storage.setItem(CHAVE_LISTAS_V2, JSON.stringify(env))
    return true
  } catch {
    return false
  }
}

function registrosPorId(valor: unknown): Map<string, Record<string, unknown>> {
  const registros = new Map<string, Record<string, unknown>>()
  if (Array.isArray(valor)) {
    for (const bruto of valor) {
      const registro = registroBruto(bruto)
      if (typeof registro.id === 'string' && !registros.has(registro.id.trim())) {
        registros.set(registro.id.trim(), registro)
      }
    }
  }
  return registros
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
