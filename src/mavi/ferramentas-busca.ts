import type { BaseMavi } from './base'
import {
  CATEGORIAS_CANONICAS,
  type CategoriaCanonica,
  type OfertaCard,
  type OfertaPorKgCard,
} from './contratos'
import { linhaCard } from './ferramentas'
import { parsearItem } from './item-parser'
import { pedidoDoItem, rejeicaoDaLinha } from './portao-existencia'
import { resolverPedido } from './resolucao-canonica'

// Ferramentas de consulta: respondem sobre o catálogo sem tocar na lista.

export interface BuscaDeProduto {
  encontrou: boolean
  rotulo: string
  menorOferta: OfertaCard | null
  ofertaPorKg: OfertaPorKgCard | null
  /** Escolhas possíveis (ambíguo) ou parecidos do catálogo (não encontrado). */
  opcoes: string[]
  /** É produto de supermercado, mas a coleta não tem. */
  semPreco: boolean
}

/** Base do "vocês têm X?": sem candidato, a resposta é não. */
export function buscarProdutos(base: BaseMavi, termo: string, agora = new Date()): BuscaDeProduto {
  const naoAchou: BuscaDeProduto = {
    encontrou: false,
    rotulo: termo,
    menorOferta: null,
    ofertaPorKg: null,
    opcoes: [],
    semPreco: false,
  }
  const item = parsearItem(termo)
  if (!item) return naoAchou
  // resolverPedido, e não resolverItem: só ele sabe que "banana" não é iogurte de banana.
  const linha = resolverPedido(base, pedidoDoItem(item, 'busca', termo))
  const rejeitado = rejeicaoDaLinha(linha)
  if (rejeitado) return { ...naoAchou, opcoes: rejeitado.alternativas }
  const card = linhaCard(base, linha, agora)
  if (linha.estado.tipo === 'sem_preco') return { ...naoAchou, rotulo: card.rotulo, semPreco: true }
  return {
    encontrou: true,
    rotulo: linha.estado.tipo === 'ambiguo' ? termo : card.rotulo,
    menorOferta: card.menorOferta,
    ofertaPorKg: card.ofertasPorKg[0] ?? null,
    opcoes: linha.estado.tipo === 'ambiguo' ? card.opcoes.map((opcao) => opcao.rotulo) : [],
    semPreco: false,
  }
}

const NOME_DA_CATEGORIA: Record<CategoriaCanonica, string> = {
  hortifruti: 'Hortifruti',
  acougue: 'Açougue',
  peixaria: 'Peixaria',
  frios: 'Frios',
  mercearia: 'Mercearia',
  padaria: 'Padaria',
  congelados: 'Congelados',
  bebidas: 'Bebidas',
  limpeza: 'Limpeza',
  higiene: 'Higiene',
  pet: 'Pet',
  utilidades: 'Utilidades',
}

/** Categoria do catálogo -> canônica. "cat-outros" não diz o que é e fica sem contagem. */
const CANONICA_DO_CATALOGO: Record<string, CategoriaCanonica> = {
  'cat-hortifruti': 'hortifruti',
  'cat-carnes': 'acougue',
  'cat-laticinios': 'frios',
  'cat-mercearia': 'mercearia',
  'cat-alimentos': 'mercearia',
  'cat-padaria': 'padaria',
  'cat-congelados': 'congelados',
  'cat-bebidas': 'bebidas',
  'cat-limpeza': 'limpeza',
  'cat-higiene': 'higiene',
  'cat-pet': 'pet',
}

export interface CategoriaListada {
  id: CategoriaCanonica
  nome: string
  produtos: number
}

export function listarCategorias(base: BaseMavi): CategoriaListada[] {
  const contagem = new Map<CategoriaCanonica, number>()
  for (const { categoryId } of base.produtos) {
    const id = CANONICA_DO_CATALOGO[categoryId]
    if (id) contagem.set(id, (contagem.get(id) ?? 0) + 1)
  }
  return CATEGORIAS_CANONICAS.map((id) => ({
    id,
    nome: NOME_DA_CATEGORIA[id],
    produtos: contagem.get(id) ?? 0,
  }))
}

export function listarMercados(base: BaseMavi): { nome: string; ultimaColeta: string | null }[] {
  return base.mercados.map(({ id, shortName }) => ({ nome: shortName, ultimaColeta: base.coletas[id] ?? null }))
}
