// Preços de farmácia raspados dos sites (Medivel), em 4 arquivos em
// `src/data/`: `farmacia-precos-estrela.json`, `-sao-joao.json`,
// `-preco-popular.json` e `-pague-menos.json` (um por farmácia).
//
// Cada item é um preço que um coletor tirou do site de uma farmácia de Cascavel:
//   {"ean": "...", "nome": "...", "marca": "...", "farmacia": "...", "preco": 12.90, "dataColeta": "2026-12-07"}
// Só aparece na página o que está no JSON — farmácia sem cobertura não é
// inventada nem listada. Com o arquivo vazio, a página mostra estado vazio
// honesto e o envio colaborativo continua sendo o caminho pra trazer preços.
//
// O envio colaborativo usa a mesma tabela `envios` do Mercavel (ver
// docs/verticais.md): o remédio e a farmácia viram ids com o prefixo `farma-`,
// pra não colidir com os ids de produtos e mercados da base de supermercados.

import { categoriaDoProduto } from './categorias-farmacia'

/**
 * Como achar a farmácia no mapa. A base só traz o nome da rede (os preços vêm dos sites, sem endereço de
 * loja), então a busca é pela rede em Cascavel: o Google Maps e o Waze mostram as lojas mais próximas de
 * quem clica. Nada de endereço inventado.
 */
export function lojaDaFarmacia(farmacia: string): { nome: string; endereco: string } {
  const nome = farmacia.trim()
  const jaDizFarmacia = /farm[aá]cia|drogaria|drogas/i.test(nome)
  return { nome: jaDizFarmacia ? nome : `Farmácia ${nome}`, endereco: '' }
}

export interface PrecoFarmacia {
  ean: string
  nome: string
  marca: string
  farmacia: string
  preco: number
  /** data da coleta, ISO (AAAA-MM-DD ou com hora) */
  dataColeta: string
}

const textoValido = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

// só entra o que tem forma de preço: nome, farmácia, preço > 0 e data válida.
export function validarPrecosFarmacia(dados: unknown): PrecoFarmacia[] {
  if (!Array.isArray(dados)) return []
  const validos: PrecoFarmacia[] = []
  for (const item of dados as Record<string, unknown>[]) {
    if (typeof item !== 'object' || item === null) continue
    const preco = Number(item.preco)
    const dataColeta = typeof item.dataColeta === 'string' ? item.dataColeta : ''
    if (!textoValido(item.nome) || !textoValido(item.farmacia)) continue
    if (!Number.isFinite(preco) || preco <= 0 || Number.isNaN(Date.parse(dataColeta))) continue
    validos.push({
      ean: typeof item.ean === 'string' ? item.ean.trim() : '',
      nome: (item.nome as string).trim(),
      marca: typeof item.marca === 'string' ? (item.marca as string).trim() : '',
      farmacia: (item.farmacia as string).trim(),
      preco,
      dataColeta,
    })
  }
  return validos
}

/** Farmácias que têm pelo menos um preço no JSON (só o que existe, nada inventado). */
export function farmaciasComPrecos(precos: PrecoFarmacia[]): string[] {
  return [...new Set(precos.map((p) => p.farmacia))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

/** Data da coleta mais recente entre os preços (null sem nenhum preço). */
export function ultimaAtualizacao(precos: PrecoFarmacia[]): string | null {
  let maior = 0
  for (const p of precos) {
    const t = Date.parse(p.dataColeta)
    if (!Number.isNaN(t) && t > maior) maior = t
  }
  return maior ? new Date(maior).toISOString().slice(0, 10) : null
}

// ---------------------------------------------------------------------------
// Busca paginada (o que a API /api/medivel-precos usa).
// A base tem 74.070 preços em 4 arquivos (~11,8 MB minificados): a página
// nunca baixa ela inteira. A busca roda no servidor, sobre a base validada,
// e devolve só uma página de 20 itens (no máximo 50). A ordenação é fixa
// (nome, farmácia, preço) pra paginação não embaralhar entre uma página e outra.
// ---------------------------------------------------------------------------

export interface BuscaPrecos {
  termo?: string
  farmacia?: string
  /** id de CATEGORIAS_FARMACIA (ex.: 'pele') */
  categoria?: string
  pagina?: number
  porPagina?: number
}

export interface PaginaPrecos {
  itens: PrecoFarmacia[]
  total: number
  pagina: number
  porPagina: number
  totalPaginas: number
}

export interface ResumoPrecos {
  total: number
  porFarmacia: { farmacia: string; total: number }[]
  ultimaAtualizacao: string | null
}

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

/** Resumo da base (total, quantos preços por farmácia, última coleta). */
export function resumoPrecos(precos: PrecoFarmacia[]): ResumoPrecos {
  const porFarmacia = new Map<string, number>()
  for (const p of precos) porFarmacia.set(p.farmacia, (porFarmacia.get(p.farmacia) ?? 0) + 1)
  return {
    total: precos.length,
    porFarmacia: [...porFarmacia.entries()]
      .map(([farmacia, total]) => ({ farmacia, total }))
      .sort((a, b) => b.total - a.total),
    ultimaAtualizacao: ultimaAtualizacao(precos),
  }
}

// classificar 74 mil linhas a cada busca seria lento: o resultado fica guardado por nome+marca
const categoriasEmCache = new Map<string, string>()
function categoriaEmCache(p: PrecoFarmacia): string {
  const chave = `${p.nome}\u0000${p.marca}`
  let id = categoriasEmCache.get(chave)
  if (!id) {
    id = categoriaDoProduto(p.nome, p.marca)
    categoriasEmCache.set(chave, id)
  }
  return id
}

export interface Remedio {
  chave: string
  nome: string
  marca: string
  /** o preço mais recente de cada farmácia, do mais barato pro mais caro */
  ofertas: PrecoFarmacia[]
}

const gruposEmCache = new WeakMap<PrecoFarmacia[], Remedio[]>()

// loja às vezes publica o código de barras trocado: a quantidade no nome ("10Cps", "21+7 Comprimidos") desempata
const QUANTIDADE = /(\d+)(?:\s*\+\s*(\d+))?\s*(?:c[aá]ps|cps|comp|cpr|dr[aá]g|sach|envelope)/i

function separarPorQuantidade(ofertas: PrecoFarmacia[]): PrecoFarmacia[][] {
  const porQtd = new Map<number, PrecoFarmacia[]>()
  for (const o of ofertas) {
    const m = QUANTIDADE.exec(o.nome)
    const qtd = m ? Number(m[1]) + Number(m[2] ?? 0) : 0
    porQtd.set(qtd, [...(porQtd.get(qtd) ?? []), o])
  }
  const semQtd = porQtd.get(0) ?? []
  porQtd.delete(0)
  const [maior = [], ...resto] = [...porQtd.values()].sort((a, b) => b.length - a.length)
  return [[...maior, ...semQtd].sort((a, b) => a.preco - b.preco), ...resto]
}

// junta pelo código de barras; sem código não dá pra afirmar que é o mesmo remédio, então fica sozinho.
// Ordem: quem dá pra comparar em mais farmácias primeiro, depois a-z
export function agruparPorRemedio(precos: PrecoFarmacia[]): Remedio[] {
  const pronto = gruposEmCache.get(precos)
  if (pronto) return pronto
  const porChave = new Map<string, Map<string, PrecoFarmacia>>()
  for (const p of precos) {
    const chave = p.ean || `${p.nome}@@${p.marca}@@${p.farmacia}`
    let porFarmacia = porChave.get(chave)
    if (!porFarmacia) porChave.set(chave, (porFarmacia = new Map()))
    const atual = porFarmacia.get(p.farmacia)
    if (!atual || p.dataColeta > atual.dataColeta || (p.dataColeta === atual.dataColeta && p.preco < atual.preco)) {
      porFarmacia.set(p.farmacia, p)
    }
  }
  const grupos = [...porChave].flatMap(([chave, porFarmacia]) => {
    const todas = [...porFarmacia.values()].sort((a, b) => a.preco - b.preco || a.farmacia.localeCompare(b.farmacia, 'pt-BR'))
    return separarPorQuantidade(todas).map((ofertas, i) => ({
      chave: i ? `${chave}-${i}` : chave,
      nome: ofertas[0].nome,
      marca: ofertas[0].marca,
      ofertas,
    }))
  })
  grupos.sort((a, b) => b.ofertas.length - a.ofertas.length || a.nome.localeCompare(b.nome, 'pt-BR'))
  gruposEmCache.set(precos, grupos)
  return grupos
}

/** Como buscarPrecos, mas uma linha por remédio. O filtro escolhe os remédios; as ofertas vêm todas, pra comparar. */
export function buscarRemedios(precos: PrecoFarmacia[], busca: BuscaPrecos = {}) {
  const combina = filtroDaBusca(busca)
  const filtrados = agruparPorRemedio(precos).filter((g) => g.ofertas.some(combina))
  const porPagina = Math.min(50, Math.max(1, Math.floor(busca.porPagina ?? 20) || 20))
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina))
  const pagina = Math.min(Math.max(1, Math.floor(busca.pagina ?? 1) || 1), totalPaginas)
  const inicio = (pagina - 1) * porPagina
  return { grupos: filtrados.slice(inicio, inicio + porPagina), total: filtrados.length, pagina, porPagina, totalPaginas }
}

function filtroDaBusca(busca: BuscaPrecos) {
  const termo = normalizar(busca.termo?.trim() ?? '')
  const farmacia = busca.farmacia?.trim() ?? ''
  const categoria = busca.categoria?.trim() ?? ''
  return (p: PrecoFarmacia) => {
    if (farmacia && p.farmacia !== farmacia) return false
    if (categoria && categoriaEmCache(p) !== categoria) return false
    if (termo && !normalizar(`${p.nome} ${p.marca} ${p.farmacia}`).includes(termo)) return false
    return true
  }
}

/** Uma página da busca: filtra por termo e farmácia, ordena e corta. */
export function buscarPrecos(precos: PrecoFarmacia[], busca: BuscaPrecos = {}): PaginaPrecos {
  const porPagina = Math.min(50, Math.max(1, Math.floor(busca.porPagina ?? 20) || 20))
  const filtrados = precos.filter(filtroDaBusca(busca))
  filtrados.sort(
    (a, b) =>
      a.nome.localeCompare(b.nome, 'pt-BR') ||
      a.farmacia.localeCompare(b.farmacia, 'pt-BR') ||
      a.preco - b.preco,
  )
  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina))
  const pagina = Math.min(Math.max(1, Math.floor(busca.pagina ?? 1) || 1), totalPaginas)
  const inicio = (pagina - 1) * porPagina
  return { itens: filtrados.slice(inicio, inicio + porPagina), total: filtrados.length, pagina, porPagina, totalPaginas }
}

// Nenhum nome de farmácia é fixo no código: a cobertura que a página mostra
// deriva só do JSON (farmaciasComPrecos). O campo do formulário aceita
// qualquer nome digitado — a lista de farmácias com site e preços (São João,
// Estrela, Nissei, Preço Popular, Drogasil, Pague Menos, Panvel) é só o
// levantamento que alimenta os coletores, não uma lista na página.

/**
 * Nome digitado ("Dipirona 500mg 20cp", "São João") -> id que o banco aceita
 * (`farma-dipirona-500mg-20cp`, `farma-sao-joao`): minúsculo, sem acento, só
 * [a-z0-9-], com o prefixo `farma-` pra não colidir com produto/mercado do
 * Mercavel. O trigger `validar_envio` aceita texto livre nesse formato.
 */
export function slugParaIdFarmacia(texto: string): string {
  const slug = texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90)
  return `farma-${slug || 'sem-nome'}`
}
