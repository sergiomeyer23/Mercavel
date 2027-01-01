import { normalizarTexto, produtoDaBase, type BaseMavi } from './base'
import type { ItemBarrado, ItemParser, LinhaMavi, TamanhoEmbalagem, UnidadeCompra } from './contratos'
import { linhaCard } from './ferramentas'
import { buscarProdutosMatching } from './matching'
import { pedidoDoItem, rejeicaoDaLinha } from './portao-existencia'
import { resolverPedido } from './resolucao-canonica'

// Mudar uma linha que já existe. O fluxo antigo (conversa.ts) e o executor do plano
// usam as mesmas funções: a regra de não perder produto certo é uma só.

export function comNovaQuantidade(
  base: BaseMavi,
  alvo: LinhaMavi,
  quantidadeCompra: number,
  unidade: UnidadeCompra | null = null,
): LinhaMavi {
  const pedido = { ...alvo.pedido, quantidadeCompra, ...(unidade ? { unidadeCompra: unidade } : {}) }
  const resolvida = resolverPedido(base, pedido)
  // Mudar a quantidade não pode derrubar produto que já estava certo na lista.
  const perdeuProduto = resolvida.estado.tipo === 'sem_preco' && alvo.estado.tipo === 'resolvido'
  return rejeicaoDaLinha(resolvida) || perdeuProduto ? { ...alvo, pedido } : resolvida
}

export type ResultadoDaTroca = { nova: LinhaMavi } | { rejeitado: ItemBarrado }

export function trocarItemDaLinha(
  base: BaseMavi,
  alvo: LinhaMavi,
  item: ItemParser,
  mensagem: string,
): ResultadoDaTroca {
  const { linhaId, quantidadeCompra } = alvo.pedido
  const nova = resolverPedido(base, { ...pedidoDoItem(item, linhaId, mensagem), quantidadeCompra })
  const rejeitado = rejeicaoDaLinha(nova)
  return rejeitado ? { rejeitado } : { nova }
}

const marcaDaLinha = (base: BaseMavi, { estado }: LinhaMavi): string =>
  estado.tipo === 'resolvido' && !estado.generico
    ? normalizarTexto(produtoDaBase(base, estado.produtoId)?.brand ?? '')
    : ''

function semMarca(termo: string, marca: string): string {
  const normalizado = normalizarTexto(termo)
  if (!marca) return normalizado
  return ` ${normalizado} `.replace(` ${marca} `, ' ').trim() || normalizado
}

/** O tamanho do produto casado: sem ele, "mais barato" seria só um pacote menor. */
function tamanhoDaLinha(base: BaseMavi, { pedido, estado }: LinhaMavi): TamanhoEmbalagem | null {
  if (pedido.tamanhoEmbalagem || estado.tipo !== 'resolvido') return pedido.tamanhoEmbalagem
  const produto = produtoDaBase(base, estado.produtoId)
  const unidade = (['g', 'kg', 'ml', 'l', 'un'] as const).find(
    (u) => u === produto?.quantityUnit.toLowerCase(),
  )
  return produto && unidade && produto.quantity > 0 ? { valor: produto.quantity, unidade } : null
}

/** O mesmo produto por outro critério; null quando o catálogo não tem opção melhor. */
export function trocarPorPreferencia(
  base: BaseMavi,
  alvo: LinhaMavi,
  preferencia: 'mais_barato' | 'outra_marca',
): LinhaMavi | null {
  const marca = marcaDaLinha(base, alvo) || normalizarTexto(alvo.pedido.marca ?? '')
  const termo = semMarca(alvo.pedido.termo, marca)
  const pedido = {
    ...alvo.pedido,
    termo,
    textoOriginal: termo,
    marca: null,
    tamanhoEmbalagem: tamanhoDaLinha(base, alvo),
  }
  if (preferencia === 'mais_barato') {
    const nova = resolverPedido(base, pedido)
    const precoAtual = linhaCard(base, alvo).menorOferta?.precoCentavos ?? Infinity
    const precoNovo = linhaCard(base, nova).menorOferta?.precoCentavos ?? Infinity
    return precoNovo < precoAtual ? nova : null
  }
  const [melhor] = buscarProdutosMatching(base, pedido)
    .filter((opcao) => !opcao.produtoId.startsWith('tipo~') && normalizarTexto(opcao.marca) !== marca)
    .sort((a, b) => (a.menorPrecoCentavos ?? Infinity) - (b.menorPrecoCentavos ?? Infinity))
  if (!melhor) return null
  return {
    pedido: { ...pedido, marca: melhor.marca || null },
    estado: { tipo: 'resolvido', produtoId: melhor.produtoId, generico: false, padraoEscolhido: false },
  }
}
