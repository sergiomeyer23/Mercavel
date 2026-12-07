// Números do portal (a home): uma linha de resumo por vertical, calculada no build pelo servidor
// (src/servidor-portal.ts), assim a home continua abrindo sem baixar nenhuma base de preços.
import { menorPrecoPorCombustivel } from './postos'
import type { Posto } from './postos'
import type { ResumoPrecos } from './farmacia'
import type { ResumoHome } from './resumo-home'

export interface ResumoPortal {
  mercavel: { produtos: number; mercados: number }
  bombavel: { postos: number; gasolina: { preco: number; posto: string } | null }
  medivel: { precos: number; farmacias: number }
}

export function montarResumoPortal(home: ResumoHome, postos: Posto[], farmacia: ResumoPrecos): ResumoPortal {
  const gasolina = menorPrecoPorCombustivel(postos).find((m) => m.combustivel === 'GASOLINA COMUM')
  return {
    mercavel: { produtos: home.totalProdutos, mercados: home.mercadosComPrecos.length },
    bombavel: {
      postos: new Set(postos.map((p) => `${p.nome}@@${p.endereco}`)).size,
      gasolina: gasolina ? { preco: gasolina.preco, posto: gasolina.posto } : null,
    },
    medivel: { precos: farmacia.total, farmacias: farmacia.porFarmacia.length },
  }
}
