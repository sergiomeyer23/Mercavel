import { lerGenerico } from '../generico'
import { normalizarTexto, type BaseMavi } from './base'
import { classificarIntencao } from './classificador-intencao'
import {
  MAVI_LIMITES,
  type EstadoMavi,
  type ItemNaoEncontrado,
  type ItemParser,
  type ItemPedido,
  type LinhaMavi,
} from './contratos'
import { resolverItem } from './ferramentas'

// Portão de existência: só entra na lista o que casa com produto, família ou
// corte real do Mercavel. O que não casa volta como rejeitado, fora das linhas.

/** Teto do termo no schema do estado (contratos.ts); acima dele a próxima mensagem seria recusada. */
const TERMO_MAXIMO = 120

export interface AdicaoDeItens {
  estado: EstadoMavi
  /** Linhas criadas nesta mensagem; soma em item que já existia não conta. */
  novas: LinhaMavi[]
  /** Itens que entraram, como linha nova ou somando em uma que já existia. */
  entraram: number
  rejeitados: ItemNaoEncontrado[]
}

export function pedidoDoItem(item: ItemParser, linhaId: string, textoOriginal: string): ItemPedido {
  return {
    linhaId,
    textoOriginal: (item.textoOriginal ?? textoOriginal).slice(0, 200),
    termo: item.termo,
    quantidadeCompra: item.quantidadeCompra,
    unidadeCompra: item.unidadeCompra,
    marca: item.marca,
    tamanhoEmbalagem: item.tamanhoEmbalagem,
    restricoes: item.restricoes,
    origem: 'regra',
  }
}

/** O item rejeitado da linha, ou null quando ela pode entrar na lista. */
export function rejeicaoDaLinha({ pedido, estado }: LinhaMavi): ItemNaoEncontrado | null {
  if (estado.tipo !== 'nao_encontrado') return null
  return {
    termo: pedido.termo,
    // "Iogurtes 170 g (mais barato de cada mercado)" é agrupamento, não produto:
    // oferecido para "banana", prometeria o que ele não garante.
    alternativas: estado.opcoes.filter((opcao) => !lerGenerico(opcao.produtoId)).map((opcao) => opcao.rotulo),
  }
}

function somarNaExistente(linhas: LinhaMavi[], nova: LinhaMavi): boolean {
  const { estado, pedido } = nova
  if (estado.tipo !== 'resolvido') return false
  const existente = linhas.find(
    (linha) =>
      linha.estado.tipo === 'resolvido' &&
      linha.estado.produtoId === estado.produtoId &&
      linha.pedido.unidadeCompra === pedido.unidadeCompra,
  )
  if (!existente) return false
  existente.pedido = {
    ...existente.pedido,
    quantidadeCompra: Math.min(999, existente.pedido.quantidadeCompra + pedido.quantidadeCompra),
  }
  return true
}

const idDaLinha = (idMensagem: string, indice: number): string =>
  `${idMensagem}-${indice + 1}`.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80)

/** O portão: toda linha criada por mensagem passa por aqui antes de entrar no estado. */
function passarPeloPortao(estado: EstadoMavi, candidatas: LinhaMavi[]): AdicaoDeItens {
  const linhas = [...estado.linhas]
  const novas: LinhaMavi[] = []
  const rejeitados: ItemNaoEncontrado[] = []
  let entraram = 0
  for (const candidata of candidatas) {
    const rejeitado = rejeicaoDaLinha(candidata)
    if (rejeitado) {
      rejeitados.push(rejeitado)
      continue
    }
    if (somarNaExistente(linhas, candidata)) {
      entraram += 1
      continue
    }
    if (linhas.length >= MAVI_LIMITES.linhasNaLista) continue
    linhas.push(candidata)
    novas.push(candidata)
    entraram += 1
  }
  return { estado: { ...estado, linhas }, novas, entraram, rejeitados }
}

export function adicionarItens(
  base: BaseMavi,
  estado: EstadoMavi,
  itens: ItemParser[],
  idMensagem: string,
  textoOriginal: string,
): AdicaoDeItens {
  const candidatas = itens
    // "arroz e quem te criou": o papo no meio da lista não é produto procurado.
    .filter((item) => classificarIntencao(item.textoOriginal ?? item.termo).intencao !== 'papo')
    .map((item, indice) =>
      resolverItem(base, pedidoDoItem(item, idDaLinha(idMensagem, indice), textoOriginal)),
    )
  return passarPeloPortao(estado, candidatas)
}

/**
 * Mensagem que é o nome exato de um produto, como a alternativa que a Mavi acabou
 * de oferecer. O parser partiria "Iogurte Maçã e Banana" em dois pedidos.
 */
export function adicionarPeloNome(
  base: BaseMavi,
  estado: EstadoMavi,
  mensagem: string,
  idMensagem: string,
): AdicaoDeItens | null {
  const nome = normalizarTexto(mensagem)
  const achado = base.indexados.find(
    ({ produto, nomeNormalizado }) =>
      nomeNormalizado === nome && (base.ofertasPorProduto.get(produto.id) ?? []).length > 0,
  )
  if (!achado) return null
  const linha: LinhaMavi = {
    pedido: {
      linhaId: idDaLinha(idMensagem, 0),
      textoOriginal: mensagem.slice(0, 200),
      termo: nome.slice(0, TERMO_MAXIMO),
      quantidadeCompra: 1,
      unidadeCompra: 'un',
      marca: null,
      tamanhoEmbalagem: null,
      restricoes: [],
      origem: 'regra',
    },
    estado: { tipo: 'resolvido', produtoId: achado.produto.id, generico: false, padraoEscolhido: false },
  }
  return passarPeloPortao(estado, [linha])
}

/** Limpa as linhas "não achei esse" que a versão anterior deixava na lista. */
export function retirarInexistentes(estado: EstadoMavi): { estado: EstadoMavi; retirados: string[] } {
  const inexistentes = estado.linhas.filter((linha) => linha.estado.tipo === 'nao_encontrado')
  if (inexistentes.length === 0) return { estado, retirados: [] }
  return {
    estado: { ...estado, linhas: estado.linhas.filter((linha) => !inexistentes.includes(linha)) },
    retirados: inexistentes.map((linha) => linha.pedido.termo),
  }
}
