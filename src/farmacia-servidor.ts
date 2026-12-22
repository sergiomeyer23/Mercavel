// Base completa de preços de farmácia, só no servidor. O arquivo único não sobe pela API do GitHub, por isso
// ela é dividida por farmácia (lista espelhada em scripts/montar-farmacia-precos.mjs, PUBLICAVEIS).
// A validação descarta linha fora do formato sem corrigir nada.
import { validarPrecosFarmacia } from './farmacia'
import type { PrecoFarmacia } from './farmacia'

let base: Promise<PrecoFarmacia[]> | null = null

export function carregarBaseDeFarmacia(): Promise<PrecoFarmacia[]> {
  base ??= Promise.all([
    import('./data/farmacia-precos-estrela.json'),
    import('./data/farmacia-precos-sao-joao.json'),
    import('./data/farmacia-precos-preco-popular.json'),
    import('./data/farmacia-precos-pague-menos.json'),
  ]).then((modulos) => validarPrecosFarmacia(modulos.flatMap((modulo) => modulo.default)))
  return base
}
