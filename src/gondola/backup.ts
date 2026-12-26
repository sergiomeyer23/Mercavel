// Continuidade da lista na home e backup/importação da lista ativa no fragmento da URL.
// - Fragmento (#backup-lista=v1.<checksum>.<base64url>) nunca vai para o servidor.
// - Formato v1 congelado com checksum FNV-1a 32-bit para detectar truncamento/adulteração.
// - Validação defensiva estrita na importação (`mcdonald-web-security-developers`, `kleppmann-ddia`).

import { arredondarCentavos, limparQuantidade } from './calculos'
import { SETORES_VALIDOS, UNIDADES_VALIDAS } from './setores'
import { LIMITES_COMPRA } from './tipos'
import type {
  ItemListaGenerica,
  ListaSalva,
  ModoPrecoItem,
  SetorMercadoId,
  UnidadeItem,
} from './tipos'

export const PREFIXO_FRAGMENTO_BACKUP = '#backup-lista='
export const VERSAO_BACKUP_ATUAL = 1
const MAX_COMPRIMENTO_PRODUTO_ID = 120
const MAX_TAMANHO_FRAGMENTO_CARACTERES = 64_000

export interface ResumoContinuidadeLista {
  listaId: string
  pendentes: number
}

export interface ItemBackupImportavel {
  nome: string
  quantidade: number
  unidade: UnidadeItem
  setor: SetorMercadoId
  pego: boolean
  precoGondola: number | null
  modoPreco: ModoPrecoItem
  produtoId?: string | null
}

export interface BackupListaDecodificado {
  versao: number
  nome: string
  criadoEm: string
  totalItens: number
  qtdPendentes: number
  itens: ItemBackupImportavel[]
}

export type ResultadoDecodificacaoBackup =
  | { tipo: 'nenhum' }
  | { tipo: 'erro'; codigo: 'versao_futura' | 'corrompido' | 'invalido'; mensagem: string }
  | { tipo: 'valido'; backup: BackupListaDecodificado }

export interface ResultadoBackupGerado {
  fragmento: string
  url: string
  totalItens: number
  qtdPendentes: number
}

/**
 * Escolhe a lista mais recentemente atualizada que ainda tem itens pendentes (`!pego`).
 * Retorna apenas o ID e a contagem — nunca expõe nomes de itens nem nome da lista na home.
 */
export function escolherListaParaContinuar(
  listas: readonly ListaSalva[],
  listaAtivaId: string,
): ResumoContinuidadeLista | null {
  let melhor: { listaId: string; pendentes: number; tempo: number; ehAtiva: boolean } | null = null

  for (const lista of listas) {
    const pendentes = lista.itens.filter((i) => !i.pego).length
    if (pendentes <= 0) continue

    const tempoBruto = Date.parse(lista.atualizadaEm ?? lista.criadaEm)
    const tempo = Number.isNaN(tempoBruto) ? 0 : tempoBruto
    const ehAtiva = lista.id === listaAtivaId

    if (
      !melhor ||
      tempo > melhor.tempo ||
      (tempo === melhor.tempo && ehAtiva && !melhor.ehAtiva)
    ) {
      melhor = { listaId: lista.id, pendentes, tempo, ehAtiva }
    }
  }

  return melhor ? { listaId: melhor.listaId, pendentes: melhor.pendentes } : null
}

/** Hash FNV-1a 32-bit em 8 dígitos hexadecimais minúsculos para detectar links truncados ou adulterados. */
export function calcularChecksumBackup(texto: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    hash ^= texto.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function bytesParaBase64Url(bytes: Uint8Array): string {
  let base64: string
  if (typeof Buffer !== 'undefined') {
    base64 = Buffer.from(bytes).toString('base64')
  } else {
    let bin = ''
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i])
    }
    base64 = btoa(bin)
  }
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function base64UrlParaBytes(texto: string): Uint8Array | null {
  if (!texto || !/^[A-Za-z0-9_-]+$/.test(texto)) return null
  const padLen = (4 - (texto.length % 4)) % 4
  const base64 = texto.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen)
  try {
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(base64, 'base64'))
    }
    const bin = atob(base64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i)
    }
    return bytes
  } catch {
    return null
  }
}

type TuplaItemV1 =
  | [string, number, UnidadeItem, SetorMercadoId, 0 | 1]
  | [string, number, UnidadeItem, SetorMercadoId, 0 | 1, number | null]
  | [string, number, UnidadeItem, SetorMercadoId, 0 | 1, number | null, 0 | 1]
  | [string, number, UnidadeItem, SetorMercadoId, 0 | 1, number | null, 0 | 1, string | null]

interface PayloadBackupV1 {
  v: 1
  n: string
  d: string
  it: TuplaItemV1[]
}

function serializarItemV1(item: ItemListaGenerica): TuplaItemV1 {
  const nome = item.nome.trim().slice(0, LIMITES_COMPRA.maxNomeItem)
  const qtd = limparQuantidade(item.quantidade)
  const un: UnidadeItem = item.unidade && UNIDADES_VALIDAS.has(item.unidade) ? item.unidade : 'un'
  const setor: SetorMercadoId = item.setor && SETORES_VALIDOS.has(item.setor) ? item.setor : 'geral'
  const pego: 0 | 1 = item.pego ? 1 : 0
  const preco =
    typeof item.precoGondola === 'number' &&
    Number.isFinite(item.precoGondola) &&
    item.precoGondola >= 0 &&
    item.precoGondola <= LIMITES_COMPRA.maxPreco
      ? arredondarCentavos(item.precoGondola)
      : null
  const modo: 0 | 1 = item.modoPreco === 'total' ? 1 : 0
  const produtoId =
    typeof item.produtoId === 'string' && item.produtoId.trim()
      ? item.produtoId.trim().slice(0, MAX_COMPRIMENTO_PRODUTO_ID)
      : null

  if (produtoId !== null) return [nome, qtd, un, setor, pego, preco, modo, produtoId]
  if (modo === 1) return [nome, qtd, un, setor, pego, preco, modo]
  if (preco !== null) return [nome, qtd, un, setor, pego, preco]
  return [nome, qtd, un, setor, pego]
}

export function codificarBackupLista(
  lista: ListaSalva,
  origemUrl = 'https://www.mercavel.com.br',
  agoraIso = new Date().toISOString(),
): ResultadoBackupGerado {
  const nome = lista.nome.trim().slice(0, LIMITES_COMPRA.maxNomeLista) || 'Supermercado'
  const itensValidos = lista.itens
    .filter((i) => typeof i.nome === 'string' && i.nome.trim().length > 0)
    .slice(0, LIMITES_COMPRA.maxItens)
  const payload: PayloadBackupV1 = {
    v: VERSAO_BACKUP_ATUAL,
    n: nome,
    d: agoraIso.slice(0, 19) + 'Z',
    it: itensValidos.map(serializarItemV1),
  }

  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  const codificado = bytesParaBase64Url(bytes)
  const corpo = `v${VERSAO_BACKUP_ATUAL}.${codificado}`
  const checksum = calcularChecksumBackup(corpo)
  const fragmento = `${PREFIXO_FRAGMENTO_BACKUP}v${VERSAO_BACKUP_ATUAL}.${checksum}.${codificado}`
  const baseLimpa = origemUrl.replace(/\/+$/, '')

  return {
    fragmento,
    url: `${baseLimpa}/lista${fragmento}`,
    totalItens: itensValidos.length,
    qtdPendentes: itensValidos.filter((i) => !i.pego).length,
  }
}

function extrairValorFragmento(entrada: string): string | null {
  const texto = entrada.trim()
  if (!texto) return null
  const idx = texto.indexOf(PREFIXO_FRAGMENTO_BACKUP)
  if (idx === -1) return null
  return texto.slice(idx + PREFIXO_FRAGMENTO_BACKUP.length)
}

function validarTuplaItemV1(raw: unknown): ItemBackupImportavel | null {
  if (!Array.isArray(raw) || raw.length < 5 || raw.length > 8) return null
  const [nomeRaw, qtdRaw, unRaw, setorRaw, pegoRaw, precoRaw, modoRaw, prodIdRaw] = raw

  if (typeof nomeRaw !== 'string') return null
  const nome = nomeRaw.trim()
  if (!nome || nome.length > LIMITES_COMPRA.maxNomeItem) return null

  if (typeof qtdRaw !== 'number' || !Number.isFinite(qtdRaw) || qtdRaw <= 0 || qtdRaw > LIMITES_COMPRA.maxQuantidade) {
    return null
  }
  const quantidade = limparQuantidade(qtdRaw)

  if (typeof unRaw !== 'string' || !UNIDADES_VALIDAS.has(unRaw)) return null
  if (typeof setorRaw !== 'string' || !SETORES_VALIDOS.has(setorRaw)) return null

  if (pegoRaw !== 0 && pegoRaw !== 1 && typeof pegoRaw !== 'boolean') return null
  const pego = Boolean(pegoRaw)

  let precoGondola: number | null = null
  if (precoRaw !== undefined && precoRaw !== null) {
    if (
      typeof precoRaw !== 'number' ||
      !Number.isFinite(precoRaw) ||
      precoRaw < 0 ||
      precoRaw > LIMITES_COMPRA.maxPreco
    ) {
      return null
    }
    precoGondola = arredondarCentavos(precoRaw)
  }

  let modoPreco: ModoPrecoItem = 'unitario'
  if (modoRaw !== undefined && modoRaw !== null) {
    if (modoRaw !== 0 && modoRaw !== 1) return null
    modoPreco = modoRaw === 1 ? 'total' : 'unitario'
  }

  let produtoId: string | undefined
  if (prodIdRaw !== undefined && prodIdRaw !== null) {
    if (typeof prodIdRaw !== 'string') return null
    const limpo = prodIdRaw.trim()
    if (limpo.length > MAX_COMPRIMENTO_PRODUTO_ID) return null
    if (limpo) produtoId = limpo
  }

  return {
    nome,
    quantidade,
    unidade: unRaw as UnidadeItem,
    setor: setorRaw as SetorMercadoId,
    pego,
    precoGondola,
    modoPreco,
    ...(produtoId ? { produtoId } : {}),
  }
}

export function decodificarBackupLista(hashOuUrl: string): ResultadoDecodificacaoBackup {
  const valor = extrairValorFragmento(hashOuUrl)
  if (valor === null) return { tipo: 'nenhum' }

  if (!valor || valor.length > MAX_TAMANHO_FRAGMENTO_CARACTERES) {
    return {
      tipo: 'erro',
      codigo: 'corrompido',
      mensagem:
        'Este link de backup está incompleto ou grande demais para ser importado. Suas listas atuais continuam intactas.',
    }
  }

  const partes = valor.split('.')
  if (partes.length !== 3) {
    return {
      tipo: 'erro',
      codigo: 'corrompido',
      mensagem:
        'Este link de backup está incompleto ou alterado e não pode ser importado. Suas listas atuais continuam intactas.',
    }
  }

  const [versaoStr, checksumInformado, payloadB64] = partes
  const matchVersao = /^v(\d+)$/.exec(versaoStr)
  if (!matchVersao) {
    return {
      tipo: 'erro',
      codigo: 'corrompido',
      mensagem:
        'Formato de link de backup não reconhecido. Suas listas atuais continuam intactas.',
    }
  }

  const versao = Number(matchVersao[1])
  if (!Number.isInteger(versao) || versao < 1) {
    return {
      tipo: 'erro',
      codigo: 'corrompido',
      mensagem:
        'Versão de link de backup inválida. Suas listas atuais continuam intactas.',
    }
  }

  if (versao > VERSAO_BACKUP_ATUAL) {
    return {
      tipo: 'erro',
      codigo: 'versao_futura',
      mensagem:
        'Este link de backup foi criado em uma versão mais nova do Mercavel. Recarregue a página para atualizar antes de importar. Suas listas atuais continuam intactas.',
    }
  }

  if (!/^[0-9a-f]{8}$/.test(checksumInformado)) {
    return {
      tipo: 'erro',
      codigo: 'corrompido',
      mensagem:
        'Este link de backup está incompleto ou alterado e não pode ser importado. Suas listas atuais continuam intactas.',
    }
  }

  const checksumEsperado = calcularChecksumBackup(`v${versao}.${payloadB64}`)
  if (checksumInformado !== checksumEsperado) {
    return {
      tipo: 'erro',
      codigo: 'corrompido',
      mensagem:
        'Este link de backup parece cortado ou alterado e não passou na verificação. Peça um novo link; suas listas atuais continuam intactas.',
    }
  }

  const bytes = base64UrlParaBytes(payloadB64)
  if (!bytes) {
    return {
      tipo: 'erro',
      codigo: 'corrompido',
      mensagem:
        'Não foi possível ler os dados deste link de backup. Suas listas atuais continuam intactas.',
    }
  }

  let bruto: unknown
  try {
    bruto = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return {
      tipo: 'erro',
      codigo: 'corrompido',
      mensagem:
        'Este link de backup está corrompido e não pode ser importado. Suas listas atuais continuam intactas.',
    }
  }

  if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) {
    return {
      tipo: 'erro',
      codigo: 'invalido',
      mensagem: 'Os dados deste link de backup são inválidos. Suas listas atuais continuam intactas.',
    }
  }

  const obj = bruto as Record<string, unknown>
  if (obj.v !== VERSAO_BACKUP_ATUAL) {
    return {
      tipo: 'erro',
      codigo: typeof obj.v === 'number' && obj.v > VERSAO_BACKUP_ATUAL ? 'versao_futura' : 'invalido',
      mensagem:
        typeof obj.v === 'number' && obj.v > VERSAO_BACKUP_ATUAL
          ? 'Este link de backup foi criado em uma versão mais nova do Mercavel. Suas listas atuais continuam intactas.'
          : 'Versão interna do backup incompatível. Suas listas atuais continuam intactas.',
    }
  }

  if (typeof obj.n !== 'string' || !obj.n.trim() || obj.n.trim().length > LIMITES_COMPRA.maxNomeLista) {
    return {
      tipo: 'erro',
      codigo: 'invalido',
      mensagem: 'Nome da lista inválido no link de backup. Suas listas atuais continuam intactas.',
    }
  }

  if (typeof obj.d !== 'string' || Number.isNaN(Date.parse(obj.d))) {
    return {
      tipo: 'erro',
      codigo: 'invalido',
      mensagem: 'Data inválida no link de backup. Suas listas atuais continuam intactas.',
    }
  }

  if (!Array.isArray(obj.it) || obj.it.length === 0 || obj.it.length > LIMITES_COMPRA.maxItens) {
    return {
      tipo: 'erro',
      codigo: 'invalido',
      mensagem:
        'A quantidade de itens deste link de backup é inválida (mínimo 1 e máximo 300 itens). Suas listas atuais continuam intactas.',
    }
  }

  const itens: ItemBackupImportavel[] = []
  for (const rawItem of obj.it) {
    const validado = validarTuplaItemV1(rawItem)
    if (!validado) {
      return {
        tipo: 'erro',
        codigo: 'invalido',
        mensagem:
          'Um ou mais itens do link de backup têm formato, quantidade, unidade ou categoria inválidos. Suas listas atuais continuam intactas.',
      }
    }
    itens.push(validado)
  }

  return {
    tipo: 'valido',
    backup: {
      versao: VERSAO_BACKUP_ATUAL,
      nome: obj.n.trim(),
      criadoEm: obj.d,
      totalItens: itens.length,
      qtdPendentes: itens.filter((i) => !i.pego).length,
      itens,
    },
  }
}

const ouvintesHash = new Set<() => void>()

export function obterHashBackupServidor(): string {
  return ''
}

export function obterHashBackupCliente(): string {
  return typeof window !== 'undefined' ? window.location.hash : ''
}

export function assinarHashBackup(cb: () => void): () => void {
  ouvintesHash.add(cb)
  if (typeof window !== 'undefined') {
    window.addEventListener('hashchange', cb)
  }
  return () => {
    ouvintesHash.delete(cb)
    if (typeof window !== 'undefined') {
      window.removeEventListener('hashchange', cb)
    }
  }
}

export function limparHashBackupDaUrl(): void {
  if (typeof window === 'undefined') return
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  } catch {
    // alguns ambientes restritos podem bloquear replaceState; segue com notificação local
  }
  ouvintesHash.forEach((fn) => fn())
}
