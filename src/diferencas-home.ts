// As três ordenações de "Onde a diferença está grande" no celular. Saem prontas do build: trocar de
// ordem na tela não baixa nada.
import { compararPorEconomia, escolherCestaBasica } from './cesta-basica'
import { formatarAtualizacao } from './resumo-portal'
import type { DiferencaPortal } from './resumo-portal'
import { precoVelho } from './utils'

export const ORDENS_DA_HOME = [
  { id: 'cesta-basica', rotulo: 'Cesta básica' },
  { id: 'maior-diferenca', rotulo: 'Maior diferença' },
  { id: 'menor-preco', rotulo: 'Menor preço' },
] as const

export type OrdemDaHome = (typeof ORDENS_DA_HOME)[number]['id']
export type DiferencasDaHome = Record<OrdemDaHome, DiferencaPortal[]>

/** Quatro linhas cabem na tela de 390×844 junto com título, seletor e "Ver todas". */
export const LINHAS_DA_HOME = 4

export function ordenacoesDaHome(
  diferencas: readonly DiferencaPortal[],
  limite: number = LINHAS_DA_HOME,
): DiferencasDaHome {
  const cesta = escolherCestaBasica(diferencas)
  return {
    'cesta-basica': cesta.slice(0, limite),
    'maior-diferenca': [...diferencas].sort(compararPorEconomia).slice(0, limite),
    'menor-preco': [...cesta]
      .sort((a, b) => a.menor.preco - b.menor.preco || a.id.localeCompare(b.id))
      .slice(0, limite),
  }
}

/** "01/01", no horário de Brasília. */
export function diaDaAtualizacao(iso: string): string {
  return formatarAtualizacao(iso).slice(0, 5)
}

/**
 * Data ao lado do preço: sempre que ele não for da coleta anunciada na seção (a coleta herda preço de
 * até 3 dias quando um mercado falha) ou já tiver passado do limite de preço velho. `agora` é null no
 * HTML do build, que não sabe em que dia a página vai ser aberta.
 */
export function dataJuntoAoPreco(
  coletadoEm: string,
  coletaDaSecao: string | null,
  agora: Date | null,
): string | null {
  const dia = diaDaAtualizacao(coletadoEm)
  const deOutraColeta = coletaDaSecao === null || dia !== diaDaAtualizacao(coletaDaSecao)
  return deOutraColeta || (agora !== null && precoVelho(coletadoEm, agora)) ? dia : null
}
