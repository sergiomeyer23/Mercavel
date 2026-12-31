import { expect, it } from 'vitest'
import { baseMaviNoServidor } from '../base-servidor'
import { estadoVazio, type LinhaMavi } from '../contratos'
import { processarConversa } from '../conversa'

const agora = new Date('2026-12-31T12:00:00.000Z')

const LIMITACOES_CONHECIDAS = [
  'pão francês',
  'carne moída',
  'bife',
  'costelinha',
  'bisteca suína',
  'carne',
  'creme',
  'doce de leite',
  'tira',
  'ração pedigree 10kg',
  'água 20 litros',
  '1kg de peito de frango',
  '1kg de bisteca',
  '1kg de carne',
]

// Sem gabarito: servem para achar, lendo a saída, o que os evals não cobrem.
const PEDIDOS_INEDITOS = [
  'sabão em pó 800g',
  'milho verde',
  'ervilha em lata',
  'azeitona verde',
  'azeite extra virgem 500ml',
  'vinagre de maçã',
  'fermento em pó',
  'amido de milho',
  'leite condensado',
  'creme de leite',
  'coco ralado',
  'chocolate em pó',
  'gelatina de morango',
  'miojo',
  'molho de tomate',
  'extrato de tomate',
  'batata palha',
  'bolacha de água e sal',
  'suco de uva',
  'água com gás',
  'cenoura',
  'mamão',
  'abacaxi',
  'alho',
  'presunto',
  'requeijão',
  'manteiga sem sal',
  'iogurte grego',
  'salsicha',
  'bacon',
  'esponja de aço',
  'saco de lixo 50 litros',
  'papel toalha',
  'guardanapo',
  'desinfetante',
  'escova de dente',
  'fio dental',
  'lâmina de barbear',
  'lenço umedecido',
  'areia de gato',
]

function descreverLinha({ pedido, estado }: LinhaMavi): string {
  const quantidade = `x${pedido.quantidadeCompra}${pedido.unidadeCompra}`
  if (estado.tipo === 'resolvido') return `${estado.produtoId} ${quantidade}`
  if (estado.tipo === 'por_kg') return `por_kg ${estado.corteId} ${quantidade}`
  return estado.tipo
}

function responder(mensagem: string): string {
  const resposta = processarConversa(
    baseMaviNoServidor(),
    {
      versao: 1,
      idMensagem: 'm1',
      sessaoId: 'sessao-inspecao',
      acao: 'mensagem',
      mensagem,
      estado: estadoVazio(agora),
    },
    { agora },
  )
  const rejeitados = resposta.itensNaoEncontrados.map(({ termo }) => `fora da lista: ${termo}`)
  return [...resposta.estado.linhas.map(descreverLinha), ...rejeitados].join(' | ') || '(nenhuma linha)'
}

it.each([
  ['limitações conhecidas', LIMITACOES_CONHECIDAS],
  ['pedidos inéditos', PEDIDOS_INEDITOS],
])(
  'imprime a resposta de ponta a ponta: %s',
  (nome, frases) => {
    const linhas = frases.map((frase) => `${frase} => ${responder(frase)}`)
    console.log([`== ${nome}`, ...linhas].join('\n'))
    expect(linhas).toHaveLength(frases.length)
  },
  120_000,
)
