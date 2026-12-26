import type { PrecoCompacto, ProdutoCompacto } from '../../src/compacto'
import type { IndiceBuscaBruto } from '../../src/indice-busca'

export const VERSAO_INDICE_BUSCA: number
export const TETO_GZIP_BYTES: number

export function montarIndiceBusca(
  produtos: ProdutoCompacto[],
  precos: PrecoCompacto[],
  coletas: Record<string, string>,
  agora?: Date,
): IndiceBuscaBruto

export interface StatsIndiceBusca {
  produtos: number
  produtosComClube: number
  ofertasClube: number
  rawBytes: number
  gzipBytes: number
  rawKB: number
  gzipKB: number
}

export function validarIndiceBusca(
  indice: unknown,
  produtos: ProdutoCompacto[],
  precos: PrecoCompacto[],
  coletas: Record<string, string>,
  opcoes?: { agora?: Date; tetoGzipBytes?: number },
): { problemas: string[]; stats: StatsIndiceBusca | null }
