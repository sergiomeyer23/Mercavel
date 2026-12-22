// Histórico de preços dos últimos 30 dias, gravado pelo montar-base em src/data/historico/*.json
// (formato em scripts/lib/historico.mjs). Cada página de produto baixa só a parte onde o produto está.

// [dia "AAAA-MM-DD", preço] a partir do qual o preço passou a valer; null = sem estoque
export type Ponto = [string, number | null]
// mercado -> pontos
export type HistoricoDoProduto = Record<string, Ponto[]>

export const DIAS_DO_HISTORICO = 30
export const PARTES_DO_HISTORICO = 32

// mesma conta de scripts/lib/historico.mjs (FNV-1a de 32 bits); o teste de lá confere que as duas batem
export function parteDoProduto(id: string) {
  let hash = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return String(hash % PARTES_DO_HISTORICO).padStart(2, '0')
}

type Parte = Record<string, HistoricoDoProduto>

// um import por parte, escrito por extenso: cada parte vira um arquivo separado no build e só é
// baixada quando um produto dela é aberto (funciona igual no Next e no vitest)
const partes: Record<string, () => Promise<{ default: unknown }>> = {
  '00': () => import('./data/historico/00.json'),
  '01': () => import('./data/historico/01.json'),
  '02': () => import('./data/historico/02.json'),
  '03': () => import('./data/historico/03.json'),
  '04': () => import('./data/historico/04.json'),
  '05': () => import('./data/historico/05.json'),
  '06': () => import('./data/historico/06.json'),
  '07': () => import('./data/historico/07.json'),
  '08': () => import('./data/historico/08.json'),
  '09': () => import('./data/historico/09.json'),
  '10': () => import('./data/historico/10.json'),
  '11': () => import('./data/historico/11.json'),
  '12': () => import('./data/historico/12.json'),
  '13': () => import('./data/historico/13.json'),
  '14': () => import('./data/historico/14.json'),
  '15': () => import('./data/historico/15.json'),
  '16': () => import('./data/historico/16.json'),
  '17': () => import('./data/historico/17.json'),
  '18': () => import('./data/historico/18.json'),
  '19': () => import('./data/historico/19.json'),
  '20': () => import('./data/historico/20.json'),
  '21': () => import('./data/historico/21.json'),
  '22': () => import('./data/historico/22.json'),
  '23': () => import('./data/historico/23.json'),
  '24': () => import('./data/historico/24.json'),
  '25': () => import('./data/historico/25.json'),
  '26': () => import('./data/historico/26.json'),
  '27': () => import('./data/historico/27.json'),
  '28': () => import('./data/historico/28.json'),
  '29': () => import('./data/historico/29.json'),
  '30': () => import('./data/historico/30.json'),
  '31': () => import('./data/historico/31.json'),
}

export async function carregarHistoricoDoProduto(id: string): Promise<HistoricoDoProduto> {
  const carregar = partes[parteDoProduto(id)]
  if (!carregar) return {}
  const modulo = await carregar()
  return (modulo.default as Parte)[id] ?? {}
}

// todas as partes juntas: só pro servidor (build), nunca pro navegador
export async function carregarHistoricoInteiro(): Promise<Record<string, HistoricoDoProduto>> {
  const modulos = await Promise.all(Object.values(partes).map((carregar) => carregar()))
  return Object.assign({}, ...modulos.map((m) => m.default as Parte))
}

const formatoDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// dia em Cascavel, "AAAA-MM-DD"
export function diaDeBrasilia(iso: string) {
  return formatoDia.format(new Date(iso))
}

export function somarDias(dia: string, n: number) {
  const data = new Date(`${dia}T12:00:00Z`)
  data.setUTCDate(data.getUTCDate() + n)
  return data.toISOString().slice(0, 10)
}

export interface SerieDiaria {
  marketId: string
  // um valor por dia da janela; null = sem preço naquele dia (ou antes do histórico começar)
  valores: (number | null)[]
}

// transforma os pontos (só as mudanças) em um valor por dia, de `ate - dias + 1` até `ate`
export function seriesDiarias(historico: HistoricoDoProduto, ate: string, dias = DIAS_DO_HISTORICO) {
  const listaDias = Array.from({ length: dias }, (_, i) => somarDias(ate, i - (dias - 1)))
  const series: SerieDiaria[] = Object.entries(historico)
    .map(([marketId, pontos]) => {
      let j = 0
      let atual: number | null = null
      const valores = listaDias.map((dia) => {
        while (j < pontos.length && pontos[j][0] <= dia) {
          atual = pontos[j][1]
          j++
        }
        return atual
      })
      return { marketId, valores }
    })
    .filter((s) => s.valores.some((v) => v !== null))
  return { dias: listaDias, series }
}

// primeiro valor da janela, valor no último dia, menor e maior
export function resumoDaSerie(valores: (number | null)[]) {
  const definidos = valores.filter((v): v is number => v !== null)
  if (definidos.length === 0) return null
  return {
    inicio: definidos[0],
    atual: valores[valores.length - 1],
    menor: Math.min(...definidos),
    maior: Math.max(...definidos),
  }
}

// menor preço de cada dia entre os mercados, e quem tinha esse preço; null = ninguém tinha preço
export function serieDoMenorPreco(series: SerieDiaria[]): { valores: (number | null)[]; mercados: (string | null)[] } {
  const dias = series[0]?.valores.length ?? 0
  const valores: (number | null)[] = []
  const mercados: (string | null)[] = []
  for (let i = 0; i < dias; i++) {
    let menor: number | null = null
    let mercado: string | null = null
    for (const s of series) {
      const v = s.valores[i]
      if (v !== null && (menor === null || v < menor)) {
        menor = v
        mercado = s.marketId
      }
    }
    valores.push(menor)
    mercados.push(mercado)
  }
  return { valores, mercados }
}

// média dos dias com preço; null sem nenhum preço
export function mediaDosValores(valores: (number | null)[]): number | null {
  const definidos = valores.filter((v): v is number => v !== null)
  if (definidos.length === 0) return null
  return definidos.reduce((soma, v) => soma + v, 0) / definidos.length
}

export interface VeredictoDoDia {
  tipo: 'menor' | 'acima' | 'sem-estoque'
  atual: number | null
  menor: number
  media: number | null
  mercado: string | null
  diferenca: number
}

// a leitura que o gráfico responde: o preço de hoje está no menor, acima dele ou sem estoque
export function veredictoDoMenorPreco(series: SerieDiaria[]): VeredictoDoDia | null {
  const { valores, mercados } = serieDoMenorPreco(series)
  const resumo = resumoDaSerie(valores)
  if (!resumo) return null
  const atual = resumo.atual
  if (atual === null) {
    return { tipo: 'sem-estoque', atual: null, menor: resumo.menor, media: mediaDosValores(valores), mercado: null, diferenca: 0 }
  }
  const mercado = mercados[mercados.length - 1]
  const diferenca = atual - resumo.menor
  return {
    tipo: diferenca === 0 ? 'menor' : 'acima',
    atual,
    menor: resumo.menor,
    media: mediaDosValores(valores),
    mercado,
    diferenca,
  }
}

// degraus "redondos" pro eixo Y (1, 2, 5 ou 10 vezes uma potência de 10); sem degrau quando tudo é igual
export function degrausDoEixo(min: number, max: number, alvo = 4): number[] {
  if (min === max) return []
  const intervalo = (max - min) / (alvo - 1)
  const potencia = 10 ** Math.floor(Math.log10(intervalo))
  const resto = intervalo / potencia
  const passo = (resto <= 1 ? 1 : resto <= 2 ? 2 : resto <= 5 ? 5 : 10) * potencia
  const degraus: number[] = []
  for (let v = Math.ceil(min / passo) * passo; v <= max + 1e-9; v += passo) {
    degraus.push(Math.round(v * 100) / 100)
  }
  return degraus
}
