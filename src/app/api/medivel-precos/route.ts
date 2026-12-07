import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { buscarPrecos, resumoPrecos, validarPrecosFarmacia } from '../../../farmacia'
import type { PrecoFarmacia } from '../../../farmacia'

// Busca paginada nos preços de farmácia (Medivel).
//
// O JSON `src/data/farmacia-precos.json` tem 74.070 preços (15,5 MB): ele é
// importado aqui, no servidor, e a página só recebe uma página de no máximo
// 50 itens por vez — o navegador nunca baixa a base inteira nem vê o JSON no
// bundle do cliente. A base validada fica em memória (módulo) entre as
// chamadas; a validação descarta linhas fora do formato sem corrigir nada:
// preço acima de R$ 10.000 ou abaixo de R$ 1,00 passa, como vem na coleta
// (ver docs/verticais.md, seção de anomalias).

let base: PrecoFarmacia[] | null = null

async function carregarBase(): Promise<PrecoFarmacia[]> {
  if (!base) {
    const modulo = await import('../../../data/farmacia-precos.json')
    base = validarPrecosFarmacia(modulo.default)
  }
  return base
}

export async function GET(requisicao: NextRequest) {
  const params = requisicao.nextUrl.searchParams
  const precos = await carregarBase()
  const pagina = buscarPrecos(precos, {
    termo: params.get('q') ?? '',
    farmacia: params.get('farmacia') ?? '',
    pagina: Number(params.get('page') ?? '1'),
    porPagina: Number(params.get('perPage') ?? '20'),
  })
  return NextResponse.json({ ...resumoPrecos(precos), ...pagina })
}
