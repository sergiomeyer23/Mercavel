// Onde a pessoa estava na home ao abrir um produto: voltar devolve a ordenação e a rolagem.
// Guardado na entrada do histórico, e não em sessionStorage, para valer só na volta: abrir a home de
// novo pelo logo ou pelo endereço cria outra entrada e começa do topo, em Cesta básica.
import { ORDENS_DA_HOME } from '../../diferencas-home'
import type { OrdemDaHome } from '../../diferencas-home'

const CHAVE = 'mercavelSaidaDaHome'

export interface SaidaDaHome {
  ordem: OrdemDaHome
  rolagemY: number
}

export function guardarSaidaDaHome(ordem: OrdemDaHome): void {
  const saida: SaidaDaHome = { ordem, rolagemY: window.scrollY }
  window.history.replaceState({ ...window.history.state, [CHAVE]: saida }, '')
}

export function lerSaidaDaHome(): SaidaDaHome | null {
  const estado = window.history.state as Record<string, unknown> | null
  const saida = estado?.[CHAVE] as Partial<SaidaDaHome> | undefined
  const ordem = ORDENS_DA_HOME.find((o) => o.id === saida?.ordem)?.id
  return ordem && typeof saida?.rolagemY === 'number' ? { ordem, rolagemY: saida.rolagemY } : null
}
