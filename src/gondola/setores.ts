// Setores (corredores do mercado), unidades de compra, auto-classificação determinística
// e formatação para compartilhamento (WhatsApp / texto) da Lista de Compras do Mercavel.
// Inspirado em uma análise clean-room do app "Suas Compras" adaptado ao estilo do Mercavel.

import { brl } from '../utils'
import { subtotalGondolaItem } from './calculos'
import type { ItemListaGenerica, SetorMercadoId, UnidadeItem } from './tipos'

export interface DefinicaoSetor {
  id: SetorMercadoId
  nome: string
  ordem: number
}

/** Ordem natural de trajeto dentro do mercado para evitar vai-e-vem nos corredores. */
export const SETORES_MERCADO: readonly DefinicaoSetor[] = [
  { id: 'hortifruti', nome: 'Hortifruti', ordem: 1 },
  { id: 'acougue', nome: 'Açougue e Peixaria', ordem: 2 },
  { id: 'padaria', nome: 'Padaria', ordem: 3 },
  { id: 'frios', nome: 'Frios e Laticínios', ordem: 4 },
  { id: 'mercearia', nome: 'Mercearia', ordem: 5 },
  { id: 'bebidas', nome: 'Bebidas', ordem: 6 },
  { id: 'limpeza', nome: 'Limpeza', ordem: 7 },
  { id: 'higiene', nome: 'Higiene', ordem: 8 },
  { id: 'farmacia', nome: 'Farmácia', ordem: 9 },
  { id: 'pet', nome: 'Pet Shop', ordem: 10 },
  { id: 'geral', nome: 'Geral', ordem: 11 },
] as const

const SETOR_POR_ID = new Map<SetorMercadoId, DefinicaoSetor>(SETORES_MERCADO.map((s) => [s.id, s]))

export const SETORES_VALIDOS: ReadonlySet<string> = new Set(SETORES_MERCADO.map((s) => s.id))

export interface DefinicaoUnidade {
  id: UnidadeItem
  sigla: string
  siglaPlural?: string
  singular: string
  plural: string
  /** Rótulo exibido no <select> de unidade (claro para o usuário sem poluir). */
  rotuloSelect: string
}

/** Ordem intuitiva dos mais usados no supermercado para o seletor de unidade. */
export const UNIDADES_ITEM: readonly DefinicaoUnidade[] = [
  { id: 'un', sigla: 'un', singular: 'unidade', plural: 'unidades', rotuloSelect: 'un' },
  { id: 'kg', sigla: 'kg', singular: 'kg', plural: 'kg', rotuloSelect: 'kg' },
  { id: 'L', sigla: 'L', singular: 'litro', plural: 'litros', rotuloSelect: 'L (litro)' },
  { id: 'fardo', sigla: 'fardo', siglaPlural: 'fardos', singular: 'fardo', plural: 'fardos', rotuloSelect: 'fardo' },
  { id: 'pct', sigla: 'pct', singular: 'pacote', plural: 'pacotes', rotuloSelect: 'pct (pacote)' },
  { id: 'cx', sigla: 'cx', singular: 'caixa', plural: 'caixas', rotuloSelect: 'cx (caixa)' },
  { id: 'g', sigla: 'g', singular: 'g', plural: 'g', rotuloSelect: 'g' },
  { id: 'ml', sigla: 'ml', singular: 'ml', plural: 'ml', rotuloSelect: 'ml' },
  { id: 'gf', sigla: 'gf', singular: 'garrafa', plural: 'garrafas', rotuloSelect: 'gf (garrafa)' },
  { id: 'dz', sigla: 'dz', singular: 'dúzia', plural: 'dúzias', rotuloSelect: 'dz (dúzia)' },
] as const

const UNIDADE_POR_ID = new Map<UnidadeItem, DefinicaoUnidade>(UNIDADES_ITEM.map((u) => [u.id, u]))

export const UNIDADES_VALIDAS: ReadonlySet<string> = new Set(UNIDADES_ITEM.map((u) => u.id))

export const ATALHOS_NOVAS_LISTAS: readonly string[] = [
  'Farmácia',
  'Açougue',
  'Feira',
  'Pet Shop',
  'Churrasco',
] as const

export function nomeDoSetor(id: SetorMercadoId | undefined): string {
  if (!id) return 'Geral'
  return SETOR_POR_ID.get(id)?.nome ?? 'Geral'
}

export function ordemDoSetor(id: SetorMercadoId | undefined): number {
  if (!id) return 11
  return SETOR_POR_ID.get(id)?.ordem ?? 11
}

export function formatarQuantidadeUnidade(quantidade: number, unidade: UnidadeItem = 'un'): string {
  const def = UNIDADE_POR_ID.get(unidade) ?? UNIDADES_ITEM[0]
  const qtdFmt = Number.isInteger(quantidade) ? String(quantidade) : String(quantidade).replace('.', ',')
  const sufixo = quantidade === 1 ? def.sigla : (def.siglaPlural ?? def.sigla)
  return `${qtdFmt} ${sufixo}`
}

export function rotuloPorUnidade(unidade: UnidadeItem = 'un'): string {
  const def = UNIDADE_POR_ID.get(unidade) ?? UNIDADES_ITEM[0]
  return def.id === 'un' ? 'un.' : def.sigla
}

export function formatarQuantidadeExtenso(quantidade: number, unidade: UnidadeItem = 'un'): string {
  const def = UNIDADE_POR_ID.get(unidade) ?? UNIDADES_ITEM[0]
  const qtdFmt = Number.isInteger(quantidade) ? String(quantidade) : String(quantidade).replace('.', ',')
  const rotulo = quantidade === 1 ? def.singular : def.plural
  return `${qtdFmt} ${rotulo}`
}

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const REGRAS_SETOR: readonly { setor: SetorMercadoId; termos: readonly string[] }[] = [
  {
    setor: 'acougue',
    termos: [
      'picanha',
      'alcatra',
      'patinho',
      'coxao',
      'acem',
      'costela',
      'contra file',
      'file mignon',
      'maminha',
      'fraldinha',
      'carne',
      'frango',
      'peito de frango',
      'coxa',
      'sobrecoxa',
      'linguica',
      'salsicha',
      'bacon',
      'lombo',
      'pernil',
      'bisteca',
      'peixe',
      'tilapia',
      'salmao',
      'camarao',
      'hamburguer',
    ],
  },
  {
    setor: 'hortifruti',
    termos: [
      'banana',
      'maca',
      'laranja',
      'limao',
      'uva',
      'mamao',
      'melancia',
      'melao',
      'abacaxi',
      'morango',
      'pera',
      'manga',
      'abacate',
      'tomate',
      'cebola',
      'alho',
      'batata',
      'cenoura',
      'alface',
      'rucula',
      'couve',
      'brocolis',
      'pepino',
      'pimentao',
      'abobrinha',
      'cheiro verde',
      'salsinha',
      'cebolinha',
      'beterraba',
      'mandioca',
      'chuchu',
      'repolho',
    ],
  },
  {
    setor: 'padaria',
    termos: [
      'pao',
      'pao frances',
      'pao de forma',
      'bisnaguinha',
      'bolo',
      'torrada',
      'croissant',
      'sonho',
      'rosca',
      'pao de queijo',
      'brioche',
    ],
  },
  {
    setor: 'frios',
    termos: [
      'leite',
      'queijo',
      'mussarela',
      'mucarela',
      'presunto',
      'mortadela',
      'peito de peru',
      'salame',
      'manteiga',
      'margarina',
      'requeijao',
      'iogurte',
      'creme de leite',
      'nata',
      'ricota',
      'coalhada',
      'ovo',
      'ovos',
      'bebida lactea',
    ],
  },
  {
    setor: 'bebidas',
    termos: [
      'cerveja',
      'chopp',
      'refrigerante',
      'coca',
      'guarana',
      'fanta',
      'sprite',
      'pepsi',
      'suco',
      'agua mineral',
      'agua com gas',
      'agua sem gas',
      'agua tonica',
      'agua de coco',
      'agua',
      'energetico',
      'vinho',
      'espumante',
      'whisky',
      'vodka',
      'gin',
      'cha gelado',
      'isotonico',
      'gatorade',
    ],
  },
  {
    setor: 'limpeza',
    termos: [
      'detergente',
      'sabao em po',
      'sabao liquido',
      'sabao em barra',
      'amaciante',
      'agua sanitaria',
      'qboa',
      'desinfetante',
      'veja',
      'multiuso',
      'limpa vidro',
      'esponja',
      'bombril',
      'la de aco',
      'saco de lixo',
      'pano de chao',
      'alvejante',
      'inseticida',
      'lustra moveis',
      'alcool 70',
      'alcool liquido',
    ],
  },
  {
    setor: 'higiene',
    termos: [
      'papel higienico',
      'shampoo',
      'xampu',
      'condicionador',
      'sabonete',
      'creme dental',
      'pasta de dente',
      'escova de dente',
      'fio dental',
      'enxaguante bucal',
      'desodorante',
      'absorvente',
      'fralda',
      'lenco umedecido',
      'cotonete',
      'algodao',
      'barbeador',
      'protetor solar',
      'hidratante',
    ],
  },
  {
    setor: 'farmacia',
    termos: [
      'dipirona',
      'paracetamol',
      'ibuprofeno',
      'dorflex',
      'neosaldina',
      'remedio',
      'medicamento',
      'vitamina',
      'curativo',
      'band aid',
      'soro fisiologico',
      'pomada',
      'xarope',
      'antigripal',
      'termometro',
      'agua oxigenada',
    ],
  },
  {
    setor: 'pet',
    termos: [
      'racao',
      'areia higienica',
      'areia para gato',
      'petisco',
      'tapete higienico',
      'sache gato',
      'sache cao',
      'coleira',
    ],
  },
  {
    setor: 'mercearia',
    termos: [
      'arroz',
      'feijao',
      'macarrao',
      'espaguete',
      'cafe',
      'acucar',
      'oleo',
      'azeite',
      'farinha',
      'fuba',
      'sal',
      'molho de tomate',
      'extrato de tomate',
      'milho',
      'ervilha',
      'atum',
      'sardinha',
      'biscoito',
      'bolacha',
      'achocolatado',
      'nescau',
      'toddy',
      'leite condensado',
      'fermento',
      'vinagre',
      'maionese',
      'ketchup',
      'mostarda',
      'tempero',
      'aveia',
      'granola',
      'cereal',
      'chocolate',
      'pipoca',
      'amendoim',
      'papel toalha',
      'papel aluminio',
      'papel filme',
      'guardanapo',
      'filtro de cafe',
    ],
  },
] as const

function contemTermo(textoNormalizado: string, termo: string): boolean {
  if (textoNormalizado === termo) return true
  return ` ${textoNormalizado} `.includes(` ${termo} `)
}

const ORDEM_PASSAGEM_SIMPLES: readonly SetorMercadoId[] = [
  'limpeza',
  'farmacia',
  'higiene',
  'pet',
  'bebidas',
  'acougue',
  'padaria',
  'frios',
  'hortifruti',
  'mercearia',
] as const

const REGRAS_POR_SETOR = new Map<SetorMercadoId, readonly string[]>(
  REGRAS_SETOR.map((r) => [r.setor, r.termos]),
)

/**
 * Classifica automaticamente um produto na categoria (corredor do mercado) usando regras determinísticas locais.
 * Avalia primeiro termos compostos ("água sanitária", "molho de tomate", "leite condensado") e depois palavras simples,
 * sem rede nem IA: resposta instantânea enquanto a pessoa digita.
 */
export function sugerirSetor(nomeProduto: string, nomeLista?: string): SetorMercadoId {
  const norm = normalizarTexto(nomeProduto)
  if (!norm) return 'geral'

  // Passagem 1: termos compostos (mais específicos) vencem palavras simples
  for (const setor of ORDEM_PASSAGEM_SIMPLES) {
    const termos = REGRAS_POR_SETOR.get(setor) ?? []
    for (const termo of termos) {
      if (termo.includes(' ') && contemTermo(norm, termo)) return setor
    }
  }

  // Passagem 2: palavras simples
  for (const setor of ORDEM_PASSAGEM_SIMPLES) {
    const termos = REGRAS_POR_SETOR.get(setor) ?? []
    for (const termo of termos) {
      if (!termo.includes(' ') && contemTermo(norm, termo)) return setor
    }
  }

  // Fallback contextual pelo nome da lista (ex.: lista "Farmácia" ou "Pet Shop")
  if (nomeLista) {
    const listaNorm = normalizarTexto(nomeLista)
    if (listaNorm.includes('farmac')) return 'farmacia'
    if (listaNorm.includes('pet')) return 'pet'
    if (listaNorm.includes('acougu') || listaNorm.includes('churrasc')) return 'acougue'
    if (listaNorm.includes('feira') || listaNorm.includes('horti')) return 'hortifruti'
    if (listaNorm.includes('padaria')) return 'padaria'
  }

  return 'geral'
}

const REGRAS_UNIDADE: readonly { unidade: UnidadeItem; termos: readonly string[] }[] = [
  { unidade: 'fardo', termos: ['fardo', 'fardos'] },
  { unidade: 'kg', termos: ['kg', 'quilo', 'quilos', 'kilo', 'kilos'] },
  { unidade: 'L', termos: ['litro', 'litros', 'lt', 'lts'] },
  { unidade: 'dz', termos: ['duzia', 'duzias'] },
  { unidade: 'cx', termos: ['caixa', 'caixas'] },
  { unidade: 'pct', termos: ['pacote', 'pacotes'] },
  { unidade: 'gf', termos: ['garrafa', 'garrafas'] },
] as const

/**
 * Sugere suavemente a unidade de medida a partir do texto digitado (ex.: "fardo de água" -> 'fardo',
 * "carne kg" -> 'kg', "leite litro" -> 'L'). Retorna null quando não há pista clara (evitando
 * falsos positivos em nomes de embalagem como "Arroz 5kg" ou "Leite 1L").
 */
export function sugerirUnidade(nomeProduto: string): UnidadeItem | null {
  const norm = normalizarTexto(nomeProduto)
  if (!norm) return null

  for (const regra of REGRAS_UNIDADE) {
    for (const termo of regra.termos) {
      if (contemTermo(norm, termo)) return regra.unidade
    }
  }

  return null
}

export interface GrupoSetor {
  setor: SetorMercadoId
  nome: string
  ordem: number
  itens: ItemListaGenerica[]
  qtdPegos: number
  qtdPendentes: number
}

/** Agrupa os itens na ordem natural de corredores do mercado, preservando a ordem dos itens dentro de cada setor. */
export function agruparItensPorSetor(itens: readonly ItemListaGenerica[]): GrupoSetor[] {
  const mapa = new Map<SetorMercadoId, ItemListaGenerica[]>()
  for (const item of itens) {
    const setor: SetorMercadoId = item.setor && SETORES_VALIDOS.has(item.setor) ? item.setor : 'geral'
    const lista = mapa.get(setor)
    if (lista) lista.push(item)
    else mapa.set(setor, [item])
  }

  return [...mapa.entries()]
    .map(([setor, lista]) => {
      const qtdPegos = lista.filter((i) => i.pego).length
      return {
        setor,
        nome: nomeDoSetor(setor),
        ordem: ordemDoSetor(setor),
        itens: lista,
        qtdPegos,
        qtdPendentes: lista.length - qtdPegos,
      }
    })
    .sort((a, b) => a.ordem - b.ordem)
}

/**
 * Monta texto limpo e organizado por setor para compartilhar a lista no WhatsApp ou copiar.
 */
export function formatarListaParaCompartilhar(
  nomeLista: string,
  itens: readonly ItemListaGenerica[],
  apenasPendentes = false,
): string {
  const filtrados = apenasPendentes ? itens.filter((i) => !i.pego) : [...itens]
  const titulo = nomeLista.trim() || 'Supermercado'
  if (filtrados.length === 0) {
    return `Lista de compras (${titulo}) — Mercavel\nNenhum item pendente.`
  }

  const grupos = agruparItensPorSetor(filtrados)
  const linhas: string[] = [`Lista de compras: ${titulo} (Mercavel)`]
  let totalEstimado = 0
  let temAlgumPreco = false

  for (const grupo of grupos) {
    linhas.push('')
    linhas.push(`*${grupo.nome}*`)
    for (const item of grupo.itens) {
      const marca = item.pego ? '☑' : '☐'
      const qtdUn = formatarQuantidadeUnidade(item.quantidade, item.unidade)
      const sub = subtotalGondolaItem(item)
      if (item.precoGondola !== null) {
        temAlgumPreco = true
        totalEstimado += sub
      }
      const trechoPreco = item.precoGondola !== null ? ` — ${brl(sub)}` : ''
      linhas.push(`${marca} ${qtdUn} ${item.nome}${trechoPreco}`)
    }
  }

  if (temAlgumPreco) {
    linhas.push('')
    linhas.push(`Total anotado na gôndola: ${brl(totalEstimado)}`)
  }

  return linhas.join('\n')
}

export function montarUrlWhatsappLista(texto: string): string {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`
}
