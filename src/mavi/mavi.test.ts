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
    const mensagem = 'chocolate da marca Inexistente'
    const [item] = parsearMensagemRegras(mensagem).itens
    expect(resolverItemMatching(base, item).estado).toMatchObject({
      tipo: 'nao_encontrado',
      motivo: 'marca_ausente',
    })
    const resposta = conversar(mensagem)
    expect(resposta.estado.linhas).toHaveLength(0)
    expect(resposta.itensNaoEncontrados.map((i) => i.termo)).toEqual([item.termo])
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
    // primeiro a lista, sem preço; comparação só quando a pessoa pede
    expect(resposta.texto).not.toContain('R$')
    expect(resposta.texto).toContain('Comparar preços')
    const comparacao = conversar('comparar minha lista', resposta.estado, 'msg-2')
    expect(comparacao.texto).toContain('Comparei sua lista')
    expect(comparacao.texto).toContain('coleta mais antiga')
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

  it('produto inexistente fica fora da lista e não trava o total', () => {
    const resposta = conversar('produto que nao existe xyz, arroz 5kg')
    expect(resposta.estado.linhas.map((l) => l.pedido.termo)).toEqual(['arroz'])
    expect(resposta.itensNaoEncontrados).toHaveLength(1)
    expect(resposta.avisos).not.toContain('item_pendente')
    const totais = resposta.cards.find((c) => c.tipo === 'totais')
    expect(totais?.tipo === 'totais' ? totais.completos.length : 0).toBeGreaterThan(0)
  })

  it('fora de escopo recusa curto com exemplos', () => {
    const resposta = conversar('qual a previsão do tempo?')
    expect(resposta.texto).toContain('conversar comigo você pode')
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

describe('conversa natural', () => {
  it('saudação e papo comum não viram produto nem repetem o total', () => {
    const comLista = conversar('leite')
    for (const mensagem of ['Oi mavi', 'Fala comigo', 'tudo bem?', 'obrigado', 'quem é você?']) {
      const resposta = conversar(mensagem, comLista.estado, `msg-${mensagem}`)
      expect(resposta.estado.linhas).toHaveLength(1)
      expect(resposta.texto).not.toContain('Montei sua lista')
      expect(resposta.modo).toBe('deterministico')
    }
    expect(conversar('Oi mavi').texto).toContain('Oi! Que bom te ver por aqui')
    expect(conversar('Fala comigo').texto).toContain('Estou aqui, pode falar comigo')
    expect(conversar('Oi mavi').estado.linhas).toHaveLength(0)
  })

  it('saudação na frente de lista continua sendo lista', () => {
    const resposta = conversar('Oi Mavi, arroz 5kg e 2 leites')
    expect(resposta.estado.linhas).toHaveLength(2)
    expect(resposta.estado.linhas.map((l) => l.pedido.termo)).toEqual(['arroz', 'leites'])
  })

  it('frase comum sem produto não polui a lista', () => {
    const resposta = conversar('meu carro quebrou ontem de manhã')
    expect(resposta.estado.linhas).toHaveLength(0)
    expect(resposta.texto).toContain('não entendi')
    expect(resposta.modo).toBe('deterministico')
  })

  it('item pendente impede total completo', () => {
    const resposta = conversar('fralda, arroz 5kg')
    expect(resposta.avisos).toContain('item_pendente')
    const totais = resposta.cards.find((c) => c.tipo === 'totais')
    expect(totais?.tipo).toBe('totais')
    if (totais?.tipo !== 'totais') throw new Error('sem card de totais')
    expect(totais.completos).toHaveLength(0)
    expect(totais.incompletos[0].faltantes.length).toBeGreaterThan(0)
    expect(resposta.texto).toContain('precisa da sua escolha')
    const comparacao = conversar('comparar minha lista', resposta.estado, 'msg-2')
    expect(comparacao.texto).toContain('total ainda é parcial')
  })
})

describe('interação ampla', () => {
  it('responde papo comum sem virar produto', () => {
    const casos: [string, string][] = [
      ['meu nome é Sérgio', 'Prazer, Sergio'],
      ['estou cansado', 'sinto muito'],
      ['estou com fome', 'Fome é um ótimo motivo'],
      ['quero economizar', 'É para isso que eu estou aqui'],
      ['tá caro', 'Está caro mesmo'],
      ['não sei', 'a gente descobre junto'],
      ['o que você sugere?', 'básico que costuma faltar'],
      ['conta uma piada', 'Por que o arroz'],
      ['kkkk', 'compra começa leve'],
    ]
    for (const [mensagem, trecho] of casos) {
      const resposta = conversar(mensagem)
      expect(resposta.texto).toContain(trecho)
      expect(resposta.estado.linhas).toHaveLength(0)
    }
  })

  it('pergunta pela lista e limpa falando', () => {
    const comLista = conversar('arroz 5kg, leite')
    const pergunta = conversar('o que tem na minha lista?', comLista.estado, 'msg-2')
    expect(pergunta.texto).toContain('Na sua lista tem 2 itens')
    const limpa = conversar('limpa a lista', comLista.estado, 'msg-3')
    expect(limpa.estado.linhas).toHaveLength(0)
    expect(limpa.texto).toContain('limpei sua lista')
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
