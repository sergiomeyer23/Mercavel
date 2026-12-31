import { normalizarTexto, type BaseMavi } from './base'
import { estadoVazio, type ItemParser, type LinhaMavi } from './contratos'
import { resumirMenoresPrecos, type ResumoDePrecos } from './orcamento'
import { OCASIOES, type EstiloOcasiao, type OcasiaoId } from './plano-acoes'
import { adicionarItens } from './portao-existencia'

// Modelos de compra por ocasião. A sugestão é proposta: resolve os itens num estado
// descartável e nunca mexe na lista da pessoa.

interface ItemDoModelo {
  nome: string
  porPessoa: number
  /** Corte se compra em kg; o resto conta por embalagem. */
  unidade: 'un' | 'kg'
}

const un = (nome: string, porPessoa: number): ItemDoModelo => ({ nome, porPessoa, unidade: 'un' })
const kg = (nome: string, porPessoa: number): ItemDoModelo => ({ nome, porPessoa, unidade: 'kg' })

const MODELOS: Record<OcasiaoId, { nome: string } & Record<EstiloOcasiao, ItemDoModelo[]>> = {
  churrasco: {
    nome: 'churrasco',
    economica: [
      un('linguiça', 0.25),
      kg('coração de frango', 0.2),
      un('farofa', 0.15),
      un('pão francês', 1),
      un('refrigerante', 0.4),
      un('carvão', 0.2),
      un('sal grosso', 0.1),
    ],
    caprichada: [
      kg('picanha', 0.25),
      kg('maminha', 0.15),
      kg('coração de frango', 0.1),
      un('linguiça', 0.25),
      un('queijo coalho', 0.2),
      un('farofa', 0.15),
      un('pão francês', 1),
      un('cerveja', 3),
      un('refrigerante', 0.4),
      un('carvão', 0.25),
      un('sal grosso', 0.1),
    ],
  },
  cafe_da_manha: {
    nome: 'café da manhã',
    economica: [
      un('café', 0.1),
      un('leite', 0.25),
      un('pão francês', 2),
      un('margarina', 0.1),
      un('banana', 1),
    ],
    caprichada: [
      un('café', 0.1),
      un('leite', 0.25),
      un('pão francês', 2),
      un('manteiga', 0.1),
      un('queijo', 0.15),
      un('presunto', 0.15),
      un('requeijão', 0.1),
      un('suco de laranja', 0.25),
      un('banana', 1),
    ],
  },
  festa: {
    nome: 'festa',
    economica: [
      un('salsicha', 0.2),
      un('pão de cachorro-quente', 0.3),
      un('extrato de tomate', 0.1),
      un('bolo', 0.1),
      un('refrigerante', 0.4),
      un('guardanapo', 0.05),
    ],
    caprichada: [
      un('salsicha', 0.2),
      un('pão de cachorro-quente', 0.3),
      un('extrato de tomate', 0.1),
      un('pão de queijo', 0.2),
      un('queijo', 0.1),
      un('bolo', 0.1),
      un('chocolate', 0.2),
      un('refrigerante', 0.4),
      un('suco de uva', 0.2),
      un('cerveja', 2),
      un('guardanapo', 0.05),
    ],
  },
  semana: {
    nome: 'compra da semana',
    economica: [
      un('arroz', 0.1),
      un('feijão', 0.25),
      un('macarrão', 0.25),
      un('óleo', 0.1),
      un('café', 0.1),
      un('leite', 1),
      un('ovo', 0.25),
      kg('coxa e sobrecoxa de frango', 0.5),
      kg('banana', 0.4),
      kg('tomate', 0.25),
      kg('cebola', 0.15),
    ],
    caprichada: [
      un('arroz', 0.1),
      un('feijão', 0.25),
      un('macarrão', 0.25),
      un('óleo', 0.1),
      un('café', 0.1),
      un('leite', 1),
      un('ovo', 0.25),
      un('queijo', 0.2),
      un('iogurte', 0.5),
      kg('carne moída', 0.3),
      kg('filé de peito de frango', 0.4),
      kg('banana', 0.4),
      kg('maçã', 0.3),
      kg('tomate', 0.25),
      kg('cebola', 0.15),
    ],
  },
}

export const PESSOAS_PADRAO = 4
const QUANTIDADE_MAXIMA = 999

const ehOcasiao = (ocasiao: string): ocasiao is OcasiaoId => (OCASIOES as readonly string[]).includes(ocasiao)

export const nomeDaOcasiao = (ocasiao: string): string =>
  ehOcasiao(ocasiao) ? MODELOS[ocasiao].nome : ocasiao.replace(/_/g, ' ')

/** Embalagem não se divide; peso arredonda para o meio quilo de cima. */
function quantidadePara({ porPessoa, unidade }: ItemDoModelo, pessoas: number): number {
  const bruta = Number((porPessoa * pessoas).toFixed(3))
  const arredondada = unidade === 'kg' ? Math.ceil(bruta * 2) / 2 : Math.ceil(bruta)
  return Math.min(arredondada, QUANTIDADE_MAXIMA)
}

function itemDoModelo(modelo: ItemDoModelo, pessoas: number): ItemParser {
  return {
    termo: normalizarTexto(modelo.nome),
    textoOriginal: modelo.nome,
    quantidadeCompra: quantidadePara(modelo, pessoas),
    unidadeCompra: modelo.unidade,
    marca: null,
    tamanhoEmbalagem: null,
    restricoes: [],
    confianca: 1,
  }
}

function rotuloDaProposta({ quantidadeCompra, unidadeCompra }: ItemParser, nome: string): string {
  const quantidade = quantidadeCompra.toLocaleString('pt-BR')
  return unidadeCompra === 'kg' ? `${quantidade} kg de ${nome}` : `${quantidade} ${nome}`
}

export interface PropostaDeOcasiao {
  ocasiao: OcasiaoId
  pessoas: number
  itens: ItemParser[]
  rotulos: string[]
  semPreco: string[]
  /** Itens do modelo que esta base não tem nem como sem preço: não são oferecidos. */
  descartados: string[]
  resumo: ResumoDePrecos
}

export function sugerirParaOcasiao(
  base: BaseMavi,
  ocasiao: string,
  pessoas: number | null,
  estilo: EstiloOcasiao,
  agora = new Date(),
): PropostaDeOcasiao | null {
  if (!ehOcasiao(ocasiao)) return null
  const quantas = pessoas ?? PESSOAS_PADRAO
  const itens: ItemParser[] = []
  const rotulos: string[] = []
  const semPreco: string[] = []
  const descartados: string[] = []
  const linhas: LinhaMavi[] = []
  for (const modelo of MODELOS[ocasiao][estilo]) {
    const item = itemDoModelo(modelo, quantas)
    const { novas } = adicionarItens(base, estadoVazio(agora), [item], 'proposta', modelo.nome)
    if (novas.length === 0) {
      descartados.push(modelo.nome)
      continue
    }
    itens.push(item)
    rotulos.push(rotuloDaProposta(item, modelo.nome))
    linhas.push(...novas)
    if (novas[0].estado.tipo === 'sem_preco') semPreco.push(modelo.nome)
  }
  return {
    ocasiao,
    pessoas: quantas,
    itens,
    rotulos,
    semPreco,
    descartados,
    resumo: resumirMenoresPrecos(base, linhas, agora),
  }
}
