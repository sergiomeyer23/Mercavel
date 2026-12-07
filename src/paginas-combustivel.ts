// Páginas de combustível para o Google: uma por combustível (gasolina, etanol, gás de cozinha), com os preços
// reais de cada posto da última pesquisa da ANP. Cada página só existe se houver preço; nada é gerado em série
// com o mesmo texto: o ranking, a média e a data mudam de página para página.
import { precosAtuais, unidadeDoCombustivel } from './postos'
import type { Posto } from './postos'

export interface ConfigDaPagina {
  slug: string
  /** nome do combustível como a ANP manda (já em maiúsculas, igual ao validarPostos) */
  combustivel: string
  /** como aparece no texto: "gasolina comum", "etanol", "gás de cozinha (botijão de 13 kg)" */
  nome: string
  h1: string
  /** começo do título da aba, antes do número */
  tituloMeta: string
  vendedor: 'posto' | 'revendedor'
}

export const PAGINAS_COMBUSTIVEL: ConfigDaPagina[] = [
  {
    slug: 'gasolina-mais-barata-cascavel',
    combustivel: 'GASOLINA COMUM',
    nome: 'gasolina comum',
    h1: 'Gasolina mais barata em Cascavel (PR)',
    tituloMeta: 'Gasolina mais barata em Cascavel (PR)',
    vendedor: 'posto',
  },
  {
    slug: 'etanol-cascavel',
    combustivel: 'ETANOL',
    nome: 'etanol',
    h1: 'Preço do etanol em Cascavel (PR)',
    tituloMeta: 'Preço do etanol em Cascavel (PR)',
    vendedor: 'posto',
  },
  {
    slug: 'gas-de-cozinha-cascavel',
    combustivel: 'GLP',
    nome: 'gás de cozinha (botijão de 13 kg)',
    h1: 'Preço do gás de cozinha em Cascavel (PR)',
    tituloMeta: 'Preço do gás de cozinha em Cascavel (PR)',
    vendedor: 'revendedor',
  },
]

export interface LinhaDoRanking {
  nome: string
  bandeira: string
  endereco: string
  bairro: string
  preco: number
  dataColeta: string
}

export interface DadosDaPagina {
  config: ConfigDaPagina
  unidade: string
  total: number
  menor: LinhaDoRanking
  maior: LinhaDoRanking
  media: number
  /** quanto o menor preço está abaixo da média, em R$ (0 sem comparação) */
  abaixoDaMedia: number
  /** data mais recente de coleta entre os preços da página (AAAA-MM-DD) */
  ultimaColeta: string
  ranking: LinhaDoRanking[]
}

const centavos = (v: number) => Math.round(v * 100) / 100

/** Os números da página, só com o preço vigente de cada posto; null sem nenhum preço desse combustível. */
export function dadosDaPagina(postos: Posto[], config: ConfigDaPagina): DadosDaPagina | null {
  const linhas: LinhaDoRanking[] = precosAtuais(postos)
    .filter((p) => p.combustivel === config.combustivel)
    .map((p) => ({
      nome: p.nome,
      bandeira: p.bandeira,
      endereco: p.endereco,
      bairro: p.bairro ?? '',
      preco: p.preco,
      dataColeta: p.dataColeta,
    }))
    .sort((a, b) => a.preco - b.preco || a.nome.localeCompare(b.nome, 'pt-BR'))
  if (linhas.length === 0) return null
  const media = centavos(linhas.reduce((t, l) => t + l.preco, 0) / linhas.length)
  const abaixo = linhas.length > 1 ? centavos(media - linhas[0].preco) : 0
  return {
    config,
    unidade: unidadeDoCombustivel(config.combustivel),
    total: linhas.length,
    menor: linhas[0],
    maior: linhas[linhas.length - 1],
    media,
    abaixoDaMedia: abaixo > 0 ? abaixo : 0,
    ultimaColeta: linhas.reduce((m, l) => (l.dataColeta > m ? l.dataColeta : m), ''),
    ranking: linhas,
  }
}

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** AAAA-MM-DD (ou com hora) -> DD/MM/AAAA */
export function diaCompleto(iso: string): string {
  const [ano, mes, dia] = iso.slice(0, 10).split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : iso
}

/** Título e descrição da aba, com os números reais da página. */
export function metadadosDaPagina(d: DadosDaPagina): { title: string; description: string } {
  const comparacao = d.abaixoDaMedia > 0 ? `, ${reais(d.abaixoDaMedia)} abaixo da média de ${reais(d.media)}` : ''
  return {
    title: `${d.config.tituloMeta}: a partir de ${reais(d.menor.preco)}`,
    description:
      `Menor preço de ${d.config.nome} em Cascavel: ${reais(d.menor.preco)} por ${d.unidade} em ${d.menor.nome}` +
      `${comparacao}. Preço de ${d.total} ${d.config.vendedor === 'posto' ? 'postos' : 'revendedores'}, ` +
      `coletas da ANP até ${diaCompleto(d.ultimaColeta)}, com mapa de cada um.`,
  }
}
