// Números do portal (a home): uma linha de resumo por vertical, calculada no build pelo servidor
// (src/servidor-portal.ts), assim a home continua abrindo sem baixar nenhuma base de preços.
// O "radar" da home (economia entre mercados, gasolina e um remédio comparável) sai das mesmas bases:
// nada aqui é número de enfeite, e o que não dá pra calcular vira null (a home esconde o bloco).
import { agruparPorProduto, precosDisponiveis } from './calculos'
import { chaveDoPosto, menorPrecoPorCombustivel } from './postos'
import type { Posto } from './postos'
import type { PrecoFarmacia, ResumoPrecos } from './farmacia'
import type { ResumoHome } from './resumo-home'
import type { Price, Product } from './types'
import { dia, precoVelho } from './utils'

export interface ResumoPortal {
  mercavel: { produtos: number; mercados: number; nomes: string[] }
  bombavel: { postos: number; gasolina: { preco: number; posto: string; coleta: string } | null }
  medivel: { precos: number; farmacias: number }
  /** mercados + postos + redes de farmácia com preço na base */
  estabelecimentos: number
}

export function montarResumoPortal(
  home: ResumoHome,
  postos: Posto[],
  farmacia: ResumoPrecos,
  nomesDosMercados: Record<string, string> = {},
): ResumoPortal {
  const gasolina = menorPrecoPorCombustivel(postos).find((m) => m.combustivel === 'GASOLINA COMUM')
  const qtdPostos = new Set(postos.map((p) => `${p.nome}@@${p.endereco}`)).size
  return {
    mercavel: {
      produtos: home.totalProdutos,
      mercados: home.mercadosComPrecos.length,
      nomes: home.mercadosComPrecos.map((id) => nomesDosMercados[id] ?? id),
    },
    bombavel: {
      postos: qtdPostos,
      gasolina: gasolina ? { preco: gasolina.preco, posto: gasolina.posto, coleta: diaDaColeta(gasolina.dataColeta) } : null,
    },
    medivel: { precos: farmacia.total, farmacias: farmacia.porFarmacia.length },
    estabelecimentos: home.mercadosComPrecos.length + qtdPostos + farmacia.porFarmacia.length,
  }
}

// ---------------------------------------------------------------------------
// Radar de economia (cartão da direita na home)
// ---------------------------------------------------------------------------

export interface RadarPortal {
  /** diferença média entre o mercado mais caro e o mais barato, nos produtos que estão em 2+ mercados */
  economia: { percentual: number; produtos: number } | null
  gasolina: { preco: number; media: number; posto: string; postos: number; coleta: string; velha: boolean } | null
  remedio: { nome: string; preco: number; media: number; farmacia: string; farmacias: number } | null
  /** média da gasolina comum em cada coleta da ANP (só coletas com postos suficientes), da mais antiga à mais nova */
  serieGasolina: number[]
}

const centavos = (v: number) => Math.round(v * 100) / 100

// "01/12": preço de combustível nunca aparece sem o dia em que foi coletado
const diaDaColeta = (iso: string) => dia(iso).slice(0, 5)

/**
 * Quanto se economiza, em média, comprando no mercado mais barato em vez do mais caro: para cada
 * produto com preço (em estoque) em 2+ mercados, (mais caro - mais barato) / mais caro; depois a
 * média entre os produtos. Percentual inteiro, como a tela mostra.
 */
export function economiaEntreMercados(precos: Price[]): RadarPortal['economia'] {
  let soma = 0
  let produtos = 0
  for (const lista of agruparPorProduto(precos).values()) {
    const menorPorMercado = new Map<string, number>()
    for (const p of precosDisponiveis(lista)) {
      menorPorMercado.set(p.marketId, Math.min(menorPorMercado.get(p.marketId) ?? Infinity, p.price))
    }
    if (menorPorMercado.size < 2) continue
    const valores = [...menorPorMercado.values()]
    const maior = Math.max(...valores)
    if (!(maior > 0)) continue
    soma += (maior - Math.min(...valores)) / maior
    produtos++
  }
  return produtos > 0 ? { percentual: Math.round((soma / produtos) * 100), produtos } : null
}

// o remédio de exemplo: o primeiro padrão que tiver um produto (mesmo código de barras) em 2+ farmácias
const PADROES_REMEDIO = [/dipirona.*\b500 ?mg/i, /dipirona/i]

/** Menor preço e média de um remédio comparável entre farmácias (cada farmácia conta com a coleta mais recente). */
export function comparativoDeRemedio(precos: PrecoFarmacia[], padroes: RegExp[] = PADROES_REMEDIO): RadarPortal['remedio'] {
  for (const padrao of padroes) {
    const porEan = new Map<string, { nome: string; porFarmacia: Map<string, PrecoFarmacia> }>()
    for (const p of precos) {
      if (!padrao.test(p.nome)) continue
      const item = porEan.get(p.ean) ?? { nome: p.nome, porFarmacia: new Map() }
      const atual = item.porFarmacia.get(p.farmacia)
      if (!atual || Date.parse(p.dataColeta) >= Date.parse(atual.dataColeta)) item.porFarmacia.set(p.farmacia, p)
      porEan.set(p.ean, item)
    }
    // mais farmácias primeiro; empate pelo código de barras, pra não mudar de um build pro outro
    const candidatos = [...porEan.entries()]
      .filter(([, i]) => i.porFarmacia.size >= 2)
      .sort((a, b) => b[1].porFarmacia.size - a[1].porFarmacia.size || (a[0] < b[0] ? -1 : 1))
    if (candidatos.length === 0) continue
    const { nome, porFarmacia } = candidatos[0][1]
    const lista = [...porFarmacia.values()].sort((a, b) => a.preco - b.preco || a.farmacia.localeCompare(b.farmacia, 'pt-BR'))
    const media = lista.reduce((t, p) => t + p.preco, 0) / lista.length
    return { nome, preco: lista[0].preco, media: centavos(media), farmacia: lista[0].farmacia, farmacias: lista.length }
  }
  return null
}

/**
 * Média da gasolina comum a cada coleta da ANP. Coleta com poucos postos não entra (a média de 2 postos
 * não é comparável com a de 17), e com menos de 3 pontos não há série pra desenhar.
 */
export function serieDaGasolina(postos: Posto[], minPostos = 5, minPontos = 3): number[] {
  const porDia = new Map<string, Map<string, number>>()
  for (const p of postos) {
    if (p.combustivel !== 'GASOLINA COMUM') continue
    const dia = p.dataColeta.slice(0, 10)
    const doDia = porDia.get(dia) ?? new Map<string, number>()
    doDia.set(chaveDoPosto(p), p.preco)
    porDia.set(dia, doDia)
  }
  const serie = [...porDia.entries()]
    .filter(([, postosDoDia]) => postosDoDia.size >= minPostos)
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([, postosDoDia]) => centavos([...postosDoDia.values()].reduce((t, v) => t + v, 0) / postosDoDia.size))
  return serie.length >= minPontos ? serie : []
}

export interface PrecoDaDiferenca {
  preco: number
  mercado: string
  /** "01/01" */
  coleta: string
  /** data real da coleta deste preço (ISO) */
  coletadoEm: string
}

export interface DiferencaPortal {
  id: string
  nome: string
  imagem: string | null
  categoria: string
  subcategoria: string | null
  menor: PrecoDaDiferenca
  maior: PrecoDaDiferenca
  diferenca: number
}

/** As maiores diferenças de preço (em reais) entre mercados na última coleta. */
export function maioresDiferencasDoPortal(
  produtos: Product[],
  precos: Price[],
  nomesDosMercados: Record<string, string> = {},
  limite = 5,
): DiferencaPortal[] {
  return diferencasEntreMercados(produtos, precos, nomesDosMercados)
    .sort((a, b) => b.diferenca - a.diferenca || a.id.localeCompare(b.id))
    .slice(0, limite)
}

/**
 * Todo produto com diferença de preço entre mercados, considerando apenas o menor preço em estoque
 * por mercado em produtos com 2+ mercados. Sem ordem definida.
 */
export function diferencasEntreMercados(
  produtos: Product[],
  precos: Price[],
  nomesDosMercados: Record<string, string> = {},
): DiferencaPortal[] {
  const precoDaDiferenca = (p: Price): PrecoDaDiferenca => ({
    preco: p.price,
    mercado: nomesDosMercados[p.marketId] ?? p.marketId,
    coleta: diaDaColeta(p.collectedAt),
    coletadoEm: p.collectedAt,
  })
  const porProduto = agruparPorProduto(precos)
  const lista: DiferencaPortal[] = []
  for (const produto of produtos) {
    const disponiveis = precosDisponiveis(porProduto.get(produto.id))
    if (disponiveis.length < 2) continue
    const menorPorMercado = new Map<string, Price>()
    for (const p of disponiveis) {
      const atual = menorPorMercado.get(p.marketId)
      if (!atual || p.price < atual.price) menorPorMercado.set(p.marketId, p)
    }
    if (menorPorMercado.size < 2) continue
    const ordenados = [...menorPorMercado.values()].sort(
      (a, b) => a.price - b.price || a.marketId.localeCompare(b.marketId),
    )
    const barato = ordenados[0]
    const caro = ordenados[ordenados.length - 1]
    const diferenca = centavos(caro.price - barato.price)
    if (!(diferenca > 0)) continue
    lista.push({
      id: produto.id,
      nome: produto.name,
      imagem: produto.imageUrl ?? null,
      categoria: produto.categoryId,
      subcategoria: produto.subcategory ?? null,
      menor: precoDaDiferenca(barato),
      maior: precoDaDiferenca(caro),
      diferenca,
    })
  }
  return lista
}

export function radarDoPortal(precosMercados: Price[], postos: Posto[], precosFarmacia: PrecoFarmacia[]): RadarPortal {
  const gasolina = menorPrecoPorCombustivel(postos).find((m) => m.combustivel === 'GASOLINA COMUM')
  return {
    economia: economiaEntreMercados(precosMercados),
    gasolina: gasolina
      ? {
          preco: gasolina.preco,
          media: gasolina.media,
          posto: gasolina.posto,
          postos: gasolina.postosNaMedia,
          coleta: diaDaColeta(gasolina.dataColeta),
          velha: precoVelho(gasolina.dataColeta),
        }
      : null,
    remedio: comparativoDeRemedio(precosFarmacia),
    serieGasolina: serieDaGasolina(postos),
  }
}

/** Coleta mais recente entre mercados (ISO com hora), postos e farmácias (só data); null sem nenhuma. */
export function atualizadoEm(coletas: Record<string, string>, postos: Posto[], ultimaDaFarmacia: string | null): string | null {
  const candidatos = [...Object.values(coletas), ...postos.map((p) => p.dataColeta), ...(ultimaDaFarmacia ? [ultimaDaFarmacia] : [])]
  let melhor: string | null = null
  let maior = 0
  for (const c of candidatos) {
    const t = Date.parse(c)
    if (!Number.isNaN(t) && t > maior) {
      maior = t
      melhor = c
    }
  }
  return melhor
}

/** "08/12 às 16:49" (horário de Brasília) quando a coleta tem hora; só "08/12" quando tem apenas a data. */
export function formatarAtualizacao(iso: string): string {
  const temHora = iso.includes('T')
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: temHora ? 'America/Sao_Paulo' : 'UTC',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso))
  const pega = (tipo: string) => partes.find((x) => x.type === tipo)?.value ?? ''
  const dia = `${pega('day')}/${pega('month')}`
  return temHora ? `${dia} às ${pega('hour')}:${pega('minute')}` : dia
}
