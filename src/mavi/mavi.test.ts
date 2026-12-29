import { describe, expect, it } from 'vitest'
import { estadoVazio, pedidoConversaSchema, type EstadoMavi, type PedidoConversa } from './contratos'
import { processarConversa } from './conversa'
import { criarBaseFixture } from './fixtures'
import { compararTotal, maioresDiferencas } from './ferramentas'
import { resolverItemMatching } from './matching'
import { parsearMensagemRegras } from './parser-regras'

const base = criarBaseFixture()
const agora = new Date('2026-12-29T15:00:00.000Z')

function pedido(
  mensagem: string,
  estado: EstadoMavi = estadoVazio(agora),
  idMensagem = 'msg-1',
): PedidoConversa {
  return {
    versao: 1,
    idMensagem,
    sessaoId: 'sessao-teste',
    acao: 'mensagem',
    mensagem,
    estado,
  }
}

function conversar(mensagem: string, estado?: EstadoMavi, idMensagem?: string) {
  return processarConversa(base, pedido(mensagem, estado, idMensagem), { agora })
}

describe('contratos da Mavi', () => {
  it('aceita pedido válido e rejeita campo extra com preço inventado', () => {
    expect(pedidoConversaSchema.safeParse(pedido('leite')).success).toBe(true)
    expect(pedidoConversaSchema.safeParse({ ...pedido('leite'), precoInventado: 1 }).success).toBe(false)
  })
})

describe('parser de regras', () => {
  it('lê lista simples com quantidade e tamanho', () => {
    const saida = parsearMensagemRegras('arroz 5kg, feijão carioca 1kg, 2 leites, café 500g')
    expect(saida.acao).toBe('montar_lista')
    expect(saida.itens).toHaveLength(4)
    expect(saida.itens[0]).toMatchObject({ termo: 'arroz', tamanhoEmbalagem: { valor: 5, unidade: 'kg' } })
    expect(saida.itens[2]).toMatchObject({ termo: 'leites', quantidadeCompra: 2 })
  })

  it('lê peso fracionário de carne', () => {
    const saida = parsearMensagemRegras('1,5 kg de picanha')
    expect(saida.itens[0]).toMatchObject({ termo: 'picanha', quantidadeCompra: 1.5, unidadeCompra: 'kg' })
  })

  it('prosa bagunçada volta com cobertura baixa para fallback/LLM futuro', () => {
    const saida = parsearMensagemRegras(
      'vou fazer um churrasco sábado pra umas 8 pessoas, pega cerveja, carvão, picanha e refrigerante sem açúcar',
    )
    expect(saida.acao).toBe('nao_entendi')
    expect(saida.cobertura).toBeLessThan(0.8)
    expect(saida.itens.map((i) => i.termo)).toContain('picanha')
  })
})

describe('matching determinístico', () => {
  it('leite sem marca/tamanho usa padrão visível', () => {
    const resposta = conversar('leite')
    const linha = resposta.estado.linhas[0]
    expect(linha.estado).toMatchObject({ tipo: 'resolvido', generico: true, padraoEscolhido: true })
    expect(resposta.avisos).toContain('padrao_barato_visivel')
  })

  it('café não vira bebida láctea sabor café', () => {
    const resultado = resolverItemMatching(base, {
      termo: 'cafe',
      quantidadeCompra: 1,
      unidadeCompra: 'un',
      marca: null,
      tamanhoEmbalagem: { valor: 500, unidade: 'g' },
      restricoes: [],
      confianca: 0.9,
    })
    expect(resultado.estado).toMatchObject({ tipo: 'resolvido', produtoId: 'tipo~cafe-em-po~500g' })
  })

  it('sinônimo e erro de digitação resolvem', () => {
    expect(conversar('bolacha recheada').estado.linhas[0].estado.tipo).toBe('resolvido')
    expect(conversar('aipim').estado.linhas[0].estado.tipo).toBe('resolvido')
    expect(conversar('arros 5kg').estado.linhas[0].estado.tipo).toBe('resolvido')
    expect(conversar('detegente').estado.linhas[0].estado.tipo).toBe('resolvido')
  })

  it('fralda sem tamanho é ambiguidade essencial com opções', () => {
    const resposta = conversar('fralda')
    expect(resposta.estado.linhas[0].estado.tipo).toBe('ambiguo')
    expect(resposta.expressao).toBe('qual-voce-quer')
    const card = resposta.cards.find((c) => c.tipo === 'opcoes_item')
    expect(card?.tipo === 'opcoes_item' ? card.opcoes.length : 0).toBeGreaterThan(1)
  })

  it('marca ausente não troca escondido', () => {
    const resposta = conversar('chocolate da marca Inexistente')
    expect(resposta.estado.linhas[0].estado).toMatchObject({
      tipo: 'nao_encontrado',
      motivo: 'marca_ausente',
    })
  })

  it('restrição sem lactose filtra de verdade', () => {
    const resposta = conversar('leite sem lactose')
    expect(resposta.estado.linhas[0].estado).toMatchObject({
      tipo: 'resolvido',
      produtoId: 'tipo~leite-sem-lactose~1000ml',
    })
  })
})

describe('conversa e total', () => {
  it('monta lista simples, separa completo de parcial e mostra data mais antiga', () => {
    const resposta = conversar('arroz 5kg, feijão carioca 1kg, 2 leites, café 500g')
    expect(resposta.modo).toBe('deterministico')
    expect(resposta.estado.linhas).toHaveLength(4)
    const totais = resposta.cards.find((c) => c.tipo === 'totais')
    expect(totais?.tipo).toBe('totais')
    if (totais?.tipo !== 'totais') throw new Error('sem card de totais')
    expect(totais.completos[0].mercadoId).toBe('barato')
    expect(totais.incompletos.some((t) => t.mercadoId === 'parcial')).toBe(true)
    expect(totais.completos.find((t) => t.mercadoId === 'completo')?.dataMaisAntiga).toContain('2026-12-20')
    expect(resposta.texto).toContain('coleta mais antiga')
  })

  it('todo preço em card carrega mercado, fonte e data', () => {
    const resposta = conversar('comparar café 500g')
    const card = resposta.cards.find((c) => c.tipo === 'produto')
    expect(card?.tipo).toBe('produto')
    if (card?.tipo !== 'produto') throw new Error('sem card de produto')
    expect(card.ofertas.length).toBeGreaterThan(0)
    for (const oferta of card.ofertas) {
      expect(oferta.mercadoNome).toBeTruthy()
      expect(oferta.fonte).toBeTruthy()
      expect(oferta.coletadoEm).toBeTruthy()
    }
  })

  it('correções removem, somam e mudam quantidade sem duplicar', () => {
    const primeira = conversar('leite, café 500g')
    const segunda = conversar('coloca mais um leite', primeira.estado, 'msg-2')
    expect(segunda.estado.linhas).toHaveLength(2)
    expect(segunda.estado.linhas[0].pedido.quantidadeCompra).toBe(2)
    const terceira = conversar('tira o café', segunda.estado, 'msg-3')
    expect(terceira.estado.linhas).toHaveLength(1)
    const quarta = conversar('muda o leite para 3', terceira.estado, 'msg-4')
    expect(quarta.estado.linhas[0].pedido.quantidadeCompra).toBe(3)
  })

  it('item por kg fica fora do total de pacotes e rotulado', () => {
    const resposta = conversar('1,5 kg de picanha, arroz 5kg')
    const lista = resposta.cards.find((c) => c.tipo === 'lista')
    expect(lista?.tipo).toBe('lista')
    if (lista?.tipo !== 'lista') throw new Error('sem lista')
    const picanha = lista.linhas.find((l) => l.estado === 'por_kg')
    expect(picanha?.entraNoTotal).toBe(false)
    expect(picanha?.ofertasPorKg[0].subtotalCentavos).toBe(11250)
    expect(resposta.avisos).toContain('item_por_kg_fora_do_total')
  })

  it('produto inexistente fica pendente fora do total', () => {
    const resposta = conversar('produto que nao existe xyz, arroz 5kg')
    expect(resposta.estado.linhas.some((l) => l.estado.tipo === 'nao_encontrado')).toBe(true)
    expect(resposta.avisos).toContain('item_pendente')
  })

  it('fora de escopo recusa curto com exemplos', () => {
    const resposta = conversar('qual a previsão do tempo?')
    expect(resposta.texto).toContain('Isso eu não sei fazer')
    expect(resposta.avisos).toContain('fora_escopo')
  })

  it('kill switch devolve modo manual sem apagar a lista', () => {
    const primeira = conversar('leite')
    const desligada = processarConversa(base, pedido('café', primeira.estado, 'msg-2'), {
      ativa: false,
      agora,
    })
    expect(desligada.modo).toBe('manual')
    expect(desligada.expressao).toBe('modo-manual')
    expect(desligada.estado.linhas).toHaveLength(1)
  })
})

describe('ferramentas', () => {
  it('divisão só recomenda com pelo menos 10% e R$ 20', () => {
    const estado = conversar('arroz 5kg, feijão carioca 1kg, café 500g, leite').estado
    const totais = compararTotal(base, estado, agora)
    if (totais.divisao) {
      expect(totais.divisao.economiaCentavos).toBeGreaterThanOrEqual(2000)
      expect(totais.divisao.economiaPct).toBeGreaterThanOrEqual(10)
      expect(totais.divisao.compras).toHaveLength(2)
    }
  })

  it('maiores diferenças trazem menor e maior com fonte e data', () => {
    const diferencas = maioresDiferencas(base, 5, agora)
    expect(diferencas.length).toBeGreaterThan(0)
    expect(diferencas[0].menor.fonte).toBeTruthy()
    expect(diferencas[0].maior.coletadoEm).toBeTruthy()
    expect(diferencas[0].diferencaCentavos).toBeGreaterThan(0)
  })

  it('preço de clube não entra no total padrão', () => {
    const estado = conversar('café 500g').estado
    const totais = compararTotal(base, estado, agora)
    const completo = totais.completos.find((t) => t.mercadoId === 'completo')
    expect(completo?.totalCentavos).toBe(1800)
    expect(completo?.usaClube).toBe(false)
  })
})
