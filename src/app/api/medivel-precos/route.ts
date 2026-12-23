import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { buscarPrecos, buscarRemedios, resumoPrecos, validarPrecosFarmacia } from '../../../farmacia'
import type { PrecoFarmacia } from '../../../farmacia'

// Busca paginada nos preços de farmácia (Medivel).
//
// Os preços vivem em 4 arquivos, um por farmácia, em `src/data/`:
// `farmacia-precos-estrela.json`, `-sao-joao.json`, `-preco-popular.json` e
// `-pague-menos.json` (juntos, 74.070 preços, ~11,8 MB minificados). O arquivo
// único de 15,5 MB não sobe pela API do GitHub (HTTP 413), por isso a base é
// dividida — e a lista de arquivos abaixo espelha os slugs de
// `scripts/montar-farmacia-precos.mjs` (PUBLICAVEIS); farmácia nova = arquivo
// novo aqui e lá. Os 4 são importados no servidor, validados uma vez e
// guardados em memória, e a página só recebe uma página de no máximo 50 itens
// por vez — o navegador nunca baixa a base inteira nem vê os JSONs no bundle
// do cliente. A validação descarta linhas fora do formato sem corrigir nada:
// preço acima de R$ 10.000 ou abaixo de R$ 1,00 passa, como vem na coleta
// (ver docs/verticais.md, seção de anomalias).

let base: PrecoFarmacia[] | null = null

async function carregarBase(): Promise<PrecoFarmacia[]> {
  if (!base) {
    const modulos = await Promise.all([
      import('../../../data/farmacia-precos-estrela.json'),
      import('../../../data/farmacia-precos-sao-joao.json'),
      import('../../../data/farmacia-precos-preco-popular.json'),
      import('../../../data/farmacia-precos-pague-menos.json'),
    ])
    base = validarPrecosFarmacia(modulos.flatMap((modulo) => modulo.default))
  }
  return base
}

// a base só muda com um novo deploy (e o deploy limpa o cache da CDN), então a resposta pode ser
// guardada na borda; o limite do termo é o mesmo da tela de busca (80 caracteres)
const CACHE = 'public, s-maxage=3600, stale-while-revalidate=86400'
const TERMO_MAX = 80

export async function GET(requisicao: NextRequest) {
  const params = requisicao.nextUrl.searchParams
  const precos = await carregarBase()
  // agrupar=1 (tela Medivel): um item por remédio, com o preço de cada farmácia
  const buscar = params.get('agrupar') === '1' ? buscarRemedios : buscarPrecos
  const pagina = buscar(precos, {
    termo: (params.get('q') ?? '').slice(0, TERMO_MAX),
    farmacia: params.get('farmacia') ?? '',
    categoria: params.get('categoria') ?? '',
    pagina: Number(params.get('page') ?? '1'),
    porPagina: Number(params.get('perPage') ?? '20'),
  })
  return NextResponse.json({ ...resumoPrecos(precos), ...pagina }, { headers: { 'Cache-Control': CACHE } })
}
