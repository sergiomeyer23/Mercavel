// Preços de combustível dos postos de Cascavel (Bombavel), a partir dos dados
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
  /** bairro, quando o CSV informa; ajuda a achar o posto no mapa */
  bairro?: string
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
      ...(textoValido(item.bairro) ? { bairro: (item.bairro as string).trim() } : {}),
      combustivel: (item.combustivel as string).trim().toUpperCase(),
      preco,
      dataColeta,
    })
  }
  return validos
}

// como o posto é reconhecido entre as linhas do CSV (id quando tem, senão nome+endereço)
export function chaveDoPosto(p: Posto): string {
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
  endereco: string
  bairro: string
  dataColeta: string
  /** média dos preços vigentes de todos os postos que vendem esse combustível */
  media: number
  /** quantos postos entraram na média */
  postosNaMedia: number
  /** quanto o menor preço está abaixo da média, em R$ (0 quando não há comparação) */
  abaixoDaMedia: number
  /** o mesmo desconto, em % da média (0 quando não há comparação) */
  percentualAbaixo: number
}

const centavos = (valor: number) => Math.round(valor * 100) / 100

/** Menor preço vigente por combustível (só depois de filtrar a coleta mais recente). */
export function menorPrecoPorCombustivel(postos: Posto[]): MenorPreco[] {
  const vigentes = precosAtuais(postos)
  const menor = new Map<string, Posto>()
  const soma = new Map<string, { total: number; qtd: number }>()
  for (const p of vigentes) {
    const atual = menor.get(p.combustivel)
    if (!atual || p.preco < atual.preco) menor.set(p.combustivel, p)
    const acc = soma.get(p.combustivel) ?? { total: 0, qtd: 0 }
    acc.total += p.preco
    acc.qtd += 1
    soma.set(p.combustivel, acc)
  }
  const resultado: MenorPreco[] = []
  for (const [combustivel, p] of menor) {
    const { total, qtd } = soma.get(combustivel) ?? { total: p.preco, qtd: 1 }
    const media = centavos(total / qtd)
    // com um posto só, ou todos no mesmo preço, não há o que comparar: nada de "0% abaixo" enfeitado
    const abaixo = qtd > 1 ? centavos(media - p.preco) : 0
    resultado.push({
      combustivel,
      preco: p.preco,
      posto: p.nome,
      bandeira: p.bandeira,
      endereco: p.endereco,
      bairro: p.bairro ?? '',
      dataColeta: p.dataColeta,
      media,
      postosNaMedia: qtd,
      abaixoDaMedia: abaixo > 0 ? abaixo : 0,
      percentualAbaixo: abaixo > 0 && media > 0 ? Math.round((abaixo / media) * 1000) / 10 : 0,
    })
  }
  return resultado.sort((a, b) => a.combustivel.localeCompare(b.combustivel, 'pt-BR'))
}

// "AUTO POSTO MUFFATO LTDA" -> "AUTO POSTO MUFFATO": o sufixo societário só atrapalha a busca no mapa
export function nomeParaBusca(nome: string): string {
  return nome.replace(/\s+(LTDA|EIRELI|S\/A|SA|ME|EPP)\.?$/i, '').trim()
}

/** Texto de busca do posto para os apps de mapa: nome, endereço, bairro e cidade. */
export function buscaDoPosto(p: { nome: string; endereco: string; bairro?: string }): string {
  return [nomeParaBusca(p.nome), p.endereco, p.bairro, 'Cascavel - PR'].filter((t) => t && t.trim()).join(', ')
}

/** Abre o posto no Google Maps (app ou site, o que a pessoa tiver). */
export function linkGoogleMaps(p: { nome: string; endereco: string; bairro?: string }): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(buscaDoPosto(p))}`
}

/** Abre o posto no Waze já pedindo a rota até lá. */
export function linkWaze(p: { nome: string; endereco: string; bairro?: string }): string {
  return `https://waze.com/ul?q=${encodeURIComponent(buscaDoPosto(p))}&navigate=yes`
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
