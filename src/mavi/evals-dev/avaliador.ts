import { classificar } from '../../taxonomia'
import { normalizarTexto, produtoDaBase, type BaseMavi } from '../base'
import type { AcaoParser, ItemParser, SaidaParser, TamanhoEmbalagem, UnidadeCompra } from '../contratos'
import { resolverItem } from '../ferramentas'
import { parsearMensagemRegras } from '../parser-regras'

// Mede as duas etapas separadas: o matching recebe o item ESPERADO, não o que o
// parser devolveu. Assim erro de parser não derruba (nem esconde) o matching.

export type MatchEsperado =
  | { estado: 'resolvido'; tipos: string[]; nome?: RegExp }
  | { estado: 'nao_encontrado' | 'ambiguo' | 'por_kg' }

export interface Medida {
  quantidade: number
  unidade: UnidadeCompra
  tamanho: TamanhoEmbalagem | null
}

export interface ItemEsperado {
  /** O primeiro alimenta o matching; os demais são grafias também aceitas do parser. */
  termos: string[]
  medidas: Medida[]
  marca: string | null
  restricoes: string[]
  restricoesProibidas: string[]
  /** null: resultado depende de decisão de produto aberta e não pontua. */
  match: MatchEsperado | null
}

export interface CasoEval {
  frase: string
  acoes: AcaoParser[]
  itens: ItemEsperado[]
  alvo?: string
  novaQuantidade?: number
  decisaoAberta?: string
}

export interface FalhaEval {
  etapa: 'parser' | 'matching'
  frase: string
  motivo: string
}

export interface PlacarEvals {
  parser: { acertos: number; total: number }
  matching: { acertos: number; total: number }
  falhas: FalhaEval[]
  dependemDeDecisao: string[]
}

const PALAVRAS_DE_LIGACAO = new Set(['de', 'da', 'do', 'das', 'dos', 'com', 'para', 'pra', 'pro'])

function nucleoDoTermo(termo: string, item: ItemEsperado): string {
  const descartaveis = new Set([
    ...normalizarTexto(item.marca ?? '').split(' '),
    ...item.restricoes.flatMap((restricao) => restricao.split('_')),
  ])
  return normalizarTexto(termo)
    .split(' ')
    .filter((palavra) => palavra && !PALAVRAS_DE_LIGACAO.has(palavra) && !descartaveis.has(palavra))
    .map((palavra) => palavra.replace(/(?<=\w{3})s$/, ''))
    .join(' ')
}

// "1,5 l" e "1500 ml" são o mesmo pedido.
function tamanhoNaMenorUnidade(tamanho: TamanhoEmbalagem | null): string {
  if (!tamanho) return 'sem tamanho'
  const { valor, unidade } = tamanho
  if (unidade === 'kg') return `${Math.round(valor * 1000)}g`
  if (unidade === 'l') return `${Math.round(valor * 1000)}ml`
  return `${valor}${unidade}`
}

function descreverMedida(medida: Medida): string {
  return `${medida.quantidade} ${medida.unidade} / ${tamanhoNaMenorUnidade(medida.tamanho)}`
}

function diferencaDoItem(obtido: ItemParser, esperado: ItemEsperado): string | null {
  const nucleo = nucleoDoTermo(obtido.termo, esperado)
  if (!esperado.termos.some((termo) => nucleoDoTermo(termo, esperado) === nucleo)) {
    return `termo: recebeu "${obtido.termo}", esperava "${esperado.termos.join('" ou "')}"`
  }
  const medida = descreverMedida({
    quantidade: obtido.quantidadeCompra,
    unidade: obtido.unidadeCompra,
    tamanho: obtido.tamanhoEmbalagem,
  })
  const medidasAceitas = esperado.medidas.map(descreverMedida)
  if (!medidasAceitas.includes(medida)) {
    return `medida de "${obtido.termo}": recebeu ${medida}, esperava ${medidasAceitas.join(' ou ')}`
  }
  // O parser não conhece o catálogo: vale a marca separada ou preservada no termo.
  const textoComMarca = normalizarTexto(`${obtido.termo} ${obtido.marca ?? ''}`)
  if (esperado.marca && !textoComMarca.includes(normalizarTexto(esperado.marca))) {
    return `marca: recebeu "${textoComMarca}", esperava "${esperado.marca}"`
  }
  const faltando = esperado.restricoes.filter((r) => !obtido.restricoes.includes(r))
  if (faltando.length > 0) return `atributo ausente em "${obtido.termo}": ${faltando.join(', ')}`
  const invertidas = esperado.restricoesProibidas.filter((r) => obtido.restricoes.includes(r))
  if (invertidas.length > 0) return `negação virou atributo em "${obtido.termo}": ${invertidas.join(', ')}`
  return null
}

export function diferencaDoParser(saida: SaidaParser, caso: CasoEval): string | null {
  if (!caso.acoes.includes(saida.acao)) {
    return `ação: recebeu ${saida.acao}, esperava ${caso.acoes.join(' ou ')}`
  }
  if (caso.alvo && normalizarTexto(saida.alvoTermo ?? '') !== normalizarTexto(caso.alvo)) {
    return `alvo: recebeu "${saida.alvoTermo}", esperava "${caso.alvo}"`
  }
  if (caso.novaQuantidade !== undefined && saida.novaQuantidade !== caso.novaQuantidade) {
    return `nova quantidade: recebeu ${saida.novaQuantidade}, esperava ${caso.novaQuantidade}`
  }
  if (saida.itens.length !== caso.itens.length) {
    const termos = saida.itens.map((item) => item.termo).join(' | ')
    return `itens: recebeu ${saida.itens.length} [${termos}], esperava ${caso.itens.length}`
  }
  for (const [indice, esperado] of caso.itens.entries()) {
    const diferenca = diferencaDoItem(saida.itens[indice], esperado)
    if (diferenca) return diferenca
  }
  return null
}

export function diferencaDoMatching(
  base: BaseMavi,
  item: ItemEsperado,
  esperado: MatchEsperado,
): string | null {
  const termo = [item.termos[0], item.marca].filter(Boolean).join(' ')
  const { quantidade, unidade, tamanho } = item.medidas[0]
  const { estado } = resolverItem(base, {
    linhaId: 'eval',
    textoOriginal: termo,
    termo,
    quantidadeCompra: quantidade,
    unidadeCompra: unidade,
    marca: null,
    tamanhoEmbalagem: tamanho,
    restricoes: item.restricoes,
    origem: 'regra',
  })
  if (estado.tipo !== esperado.estado) {
    const detalhe = estado.tipo === 'resolvido' ? ` (${estado.produtoId})` : ''
    return `"${termo}": recebeu ${estado.tipo}${detalhe}, esperava ${esperado.estado}`
  }
  if (estado.tipo !== 'resolvido' || esperado.estado !== 'resolvido') return null

  const produto = produtoDaBase(base, estado.produtoId)
  if (!produto) return `"${termo}": produto ${estado.produtoId} não existe na base`
  const tipoId = estado.generico ? estado.produtoId.split('~')[1] : classificar(produto).id
  if (!esperado.tipos.includes(tipoId)) {
    return `"${termo}": recebeu tipo ${tipoId} (${produto.name}), esperava ${esperado.tipos.join(' ou ')}`
  }
  const nome = normalizarTexto(`${produto.name} ${produto.brand}`)
  if (item.marca && !nome.includes(normalizarTexto(item.marca))) {
    return `"${termo}": recebeu "${produto.name}", esperava a marca ${item.marca}`
  }
  if (esperado.nome && !esperado.nome.test(nome)) {
    return `"${termo}": recebeu "${produto.name}", esperava nome com ${esperado.nome}`
  }
  return null
}

export function avaliarCasos(base: BaseMavi, casos: CasoEval[]): PlacarEvals {
  const placar: PlacarEvals = {
    parser: { acertos: 0, total: 0 },
    matching: { acertos: 0, total: 0 },
    falhas: [],
    dependemDeDecisao: [],
  }
  const registrar = (etapa: FalhaEval['etapa'], frase: string, motivo: string | null): void => {
    placar[etapa].total += 1
    if (motivo) placar.falhas.push({ etapa, frase, motivo })
    else placar[etapa].acertos += 1
  }
  for (const caso of casos) {
    if (caso.decisaoAberta) placar.dependemDeDecisao.push(`${caso.frase}: ${caso.decisaoAberta}`)
    registrar('parser', caso.frase, diferencaDoParser(parsearMensagemRegras(caso.frase), caso))
    for (const item of caso.itens) {
      if (item.match) registrar('matching', caso.frase, diferencaDoMatching(base, item, item.match))
    }
  }
  return placar
}
