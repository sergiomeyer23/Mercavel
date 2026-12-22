import { carregarBaseDeFarmacia } from './farmacia-servidor'
import { agruparPorEan } from './remedios'
import type { Remedio } from './remedios'

let remedios: Promise<Remedio[]> | null = null

export function remediosNoServidor(): Promise<Remedio[]> {
  remedios ??= carregarBaseDeFarmacia().then(agruparPorEan)
  return remedios
}
