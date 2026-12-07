// Preços de combustível dos postos de Cascavel (BombaVel), a partir dos dados
// da ANP em `src/data/postos.json`.
//
// O JSON tem UM item por linha do CSV: o mesmo posto aparece várias vezes, com
// combustíveis diferentes e datas de coleta diferentes. Por isso o "preço
// atual" nunca é o menor preço bruto do arquivo (pode ser de uma coleta
// antiga): primeiro fica só a coleta mais recente de cada posto+combustível
// (`precosAtuais`) e só depois se tira o menor entre os postos.
//
// Unidades: gasolina, etanol e diesel são por litro; o GLP é por BOTIJÃO de
// 13 kg (o preço, R$ 100–125, é do botijão, não do litro) e o GNV é por m³.
// A página mostra a unidade junto com o preço, sempre.

export interface Posto {
  /** id do posto, quando o CSV traz um; sem ele, o posto é identificado por nome+endereço */
  id?: string
  nome: string
  /** bandeira do posto (ex.: Petrobras, Ipiranga); string vazia quando não informada */
  bandeira: string
  endereco: string
  /** combustível como vem no CSV (ex.: GASOLINA COMUM, ETANOL, DIESEL S10, GLP) */
  combustivel: string
  preco: number
  /** data da coleta, ISO (AAAA-MM-DD ou com hora) */
  dataColeta: string
}

const textoValido = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

// só entra o que tem forma de preço: nome, combustível, preço > 0 e data válida.
// O resto é descartado em silêncio — a página mostra estado vazio, não quebra.
export function validarPostos(dados: unknown): Posto[] {
  if (!Array.isArray(dados)) return []
  const validos: Posto[] = []
  for (const item of dados as Record<string, unknown>[]) {
    if (typeof item !== 'object' || item === null) continue
    const preco = Number(item.preco)
    const dataColeta = typeof item.dataColeta === 'string' ? item.dataColeta : ''
    if (!textoValido(item.nome) || !textoValido(item.combustivel)) continue
    if (!Number.isFinite(preco) || preco <= 0 || Number.isNaN(Date.parse(dataColeta))) continue
    validos.push({
      ...(textoValido(item.id) ? { id: item.id } : {}),
      nome: (item.nome as string).trim(),
      bandeira: typeof item.bandeira === 'string' ? (item.bandeira as string).trim() : '',
      endereco: typeof item.endereco === 'string' ? (item.endereco as string).trim() : '',
      combustivel: (item.combustivel as string).trim().toUpperCase(),
      preco,
      dataColeta,
    })
  }
  return validos
}

// como o posto é reconhecido entre as linhas do CSV (id quando tem, senão nome+endereço)
function chaveDoPosto(p: Posto): string {
  const base = p.id ? p.id.trim().toLowerCase() : `${p.nome}@@${p.endereco}`
  return base
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

/**
 * Preço vigente de cada posto+combustível: só a coleta mais recente de cada
 * par. Se a mesma data aparecer duas vezes (linha duplicada no CSV), fica a
 * última linha do arquivo.
 */
export function precosAtuais(postos: Posto[]): Posto[] {
  const porPar = new Map<string, Posto>()
  for (const p of postos) {
    const chave = `${chaveDoPosto(p)}@@${p.combustivel}`
    const atual = porPar.get(chave)
    if (!atual || Date.parse(p.dataColeta) >= Date.parse(atual.dataColeta)) porPar.set(chave, p)
  }
  return [...porPar.values()]
}

export interface MenorPreco {
  combustivel: string
  preco: number
  posto: string
  bandeira: string
  dataColeta: string
}

/** Menor preço vigente por combustível (só depois de filtrar a coleta mais recente). */
export function menorPrecoPorCombustivel(postos: Posto[]): MenorPreco[] {
  const menor = new Map<string, MenorPreco>()
  for (const p of precosAtuais(postos)) {
    const atual = menor.get(p.combustivel)
    if (!atual || p.preco < atual.preco) {
      menor.set(p.combustivel, { combustivel: p.combustivel, preco: p.preco, posto: p.nome, bandeira: p.bandeira, dataColeta: p.dataColeta })
    }
  }
  return [...menor.values()].sort((a, b) => a.combustivel.localeCompare(b.combustivel, 'pt-BR'))
}

/** Unidade em que o preço é cobrado: GLP é por botijão de 13 kg, GNV por m³, o resto por litro. */
export function unidadeDoCombustivel(combustivel: string): string {
  const c = combustivel.trim().toUpperCase()
  if (c.includes('GLP')) return 'botijão de 13 kg'
  if (c.includes('GNV')) return 'm³'
  return 'litro'
}

/** Data da coleta mais recente entre os preços (null sem nenhum preço). */
export function ultimaAtualizacao(postos: Posto[]): string | null {
  let maior = 0
  for (const p of postos) {
    const t = Date.parse(p.dataColeta)
    if (!Number.isNaN(t) && t > maior) maior = t
  }
  return maior ? new Date(maior).toISOString().slice(0, 10) : null
}
