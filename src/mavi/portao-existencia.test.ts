import { describe, expect, it } from 'vitest'
import { normalizarTexto } from './base'
import { baseMaviNoServidor } from './base-servidor'
import { estadoVazio, type EstadoMavi, type LinhaMavi, type PedidoConversa } from './contratos'
import { classificarIntencao } from './classificador-intencao'
import { processarConversa } from './conversa'
import { tiposDisponiveis } from './tipos-disponiveis'

const base = baseMaviNoServidor()
const agora = new Date('2026-12-31T12:00:00.000Z')

function pedir(parcial: Partial<PedidoConversa>) {
  const pedido: PedidoConversa = {
    versao: 1,
    idMensagem: 'm1',
    sessaoId: 'sessao-portao',
    acao: 'mensagem',
    mensagem: null,
    estado: estadoVazio(agora),
    ...parcial,
  }
  return processarConversa(base, pedido, { agora })
}

const conversar = (mensagem: string, estado: EstadoMavi = estadoVazio(agora), idMensagem = 'm1') =>
  pedir({ mensagem, estado, idMensagem })

const termosDe = (estado: EstadoMavi) => estado.linhas.map((linha) => linha.pedido.termo)

function linhaInexistente(termo: string): LinhaMavi {
  return {
    pedido: {
      linhaId: 'antiga-1',
      textoOriginal: termo,
      termo,
      quantidadeCompra: 1,
      unidadeCompra: 'un',
      marca: null,
      tamanhoEmbalagem: null,
      restricoes: [],
      origem: 'regra',
    },
    estado: { tipo: 'nao_encontrado', motivo: 'sem_candidato', opcoes: [] },
  }
}

const comLinhaInexistente = (termo: string): EstadoMavi => ({
  ...estadoVazio(agora),
  linhas: [linhaInexistente(termo)],
})

describe('classificador de intenção', () => {
  it.each([
    ['Quem te criou?', 'quem_criou'],
    ['quem te programou', 'quem_criou'],
    ['quem te desenvolveu?', 'quem_criou'],
    ['Quem criou você?', 'quem_criou'],
    ['quem criou a Mavi?', 'quem_criou'],
    ['oi Mavi, quem te criou?', 'quem_criou'],
    ['quem é seu criador?', 'quem_criou'],
    ['Quem é o seu dono?', 'quem_criou'],
    ['Como não sabe?', 'reacao_nao_sabe'],
    ['como assim não sabe?', 'reacao_nao_sabe'],
    ['você não sabe', 'reacao_nao_sabe'],
    ['não sabe nada', 'reacao_nao_sabe'],
    ['você é uma IA?', 'quem_e_voce'],
    ['você é humana?', 'quem_e_voce'],
  ])('"%s" é papo (%s)', (mensagem, subtipo) => {
    expect(classificarIntencao(mensagem)).toEqual({ intencao: 'papo', subtipo })
  })

  it.each([
    'arroz 5kg',
    'arroz e quem te criou',
    'você não sabe onde tem leite?',
    'você é linda, quero café',
    '',
  ])('na dúvida ("%s") deixa o pipeline decidir', (mensagem) => {
    expect(classificarIntencao(mensagem)).toEqual({ intencao: 'indefinido', subtipo: null })
  })
})

describe('papo não vira item', () => {
  it.each([
    'Quem te criou?',
    'quem te fez?',
    'como não sabe?',
    'você não sabe?',
    'você é um robô?',
    'você é humana?',
    'qual é o seu nome?',
    'obrigado',
    'bom dia',
    'boa noite',
    'me ajuda',
    'o que você é?',
    'você é de verdade?',
    'quem é seu dono?',
    'tchau',
  ])('%s', (mensagem) => {
    const resposta = conversar(mensagem)
    expect(resposta.estado.linhas).toHaveLength(0)
    expect(resposta.itensNaoEncontrados).toEqual([])
    expect(resposta.texto).not.toContain('montei sua lista')
    expect(resposta.avisos).not.toContain('nao_entendi')
  })

  it('diz quem criou a Mavi, sem tocar na lista que já existe', () => {
    const comArroz = conversar('arroz 5kg')
    const resposta = conversar('Quem te criou?', comArroz.estado, 'm2')
    expect(resposta.texto).toContain('Sérgio Meyer')
    expect(resposta.texto).toContain('Mercavel')
    expect(resposta.estado.linhas).toEqual(comArroz.estado.linhas)
  })

  it('"como não sabe?" reconhece o limite e oferece o caminho', () => {
    const { texto } = conversar('como não sabe?')
    expect(texto).toMatch(/compras/)
    expect(texto).toMatch(/comparar preços/i)
  })
})

describe('o que não é produto de supermercado não entra na lista', () => {
  it.each(['banana de unicórnio', 'ração de unicórnio', 'chocolate de dubai', 'pneu', 'furadeira'])(
    '%s',
    (mensagem) => {
      const nome = normalizarTexto(mensagem)
      expect(base.indexados.filter((i) => i.nomeNormalizado.includes(nome))).toEqual([])
      const resposta = conversar(mensagem)
      expect(resposta.estado.linhas).toHaveLength(0)
      expect(resposta.itensNaoEncontrados.map((item) => item.termo)).toEqual([nome])
      expect(resposta.texto).toMatch(/não encontrei/i)
      expect(resposta.texto).toContain('não entrou na lista')
      expect(resposta.texto).not.toContain('montei sua lista')
    },
  )

  it('na lista mista, só o que existe entra e o resto é avisado', () => {
    const resposta = conversar('arroz 5kg e pneu')
    expect(termosDe(resposta.estado)).toEqual(['arroz'])
    expect(resposta.itensNaoEncontrados).toEqual([{ termo: 'pneu', alternativas: [] }])
    // Texto novo (humanizer, 31/12): confirmação curta do que entrou, sem o parágrafo antigo.
    expect(resposta.texto).toContain('Arroz entrou')
    expect(resposta.texto).toContain('pneu')
  })

  it('papo no meio da lista não vira item nem produto não encontrado', () => {
    const resposta = conversar('arroz e quem te criou')
    expect(termosDe(resposta.estado)).toEqual(['arroz'])
    expect(resposta.estado.linhas[0].estado.tipo).toBe('resolvido')
    expect(resposta.itensNaoEncontrados).toEqual([])
  })

  it('pergunta de preço de produto inexistente também não cria item', () => {
    const resposta = conversar('quanto custa pneu?')
    expect(resposta.estado.linhas).toHaveLength(0)
    expect(resposta.itensNaoEncontrados).toEqual([{ termo: 'pneu', alternativas: [] }])
  })

  it('troca por produto inexistente mantém o item que estava na lista', () => {
    const comLeite = conversar('leite')
    const resposta = conversar('troca o leite por pneu', comLeite.estado, 'm2')
    expect(resposta.estado.linhas).toEqual(comLeite.estado.linhas)
    expect(resposta.itensNaoEncontrados.map((item) => item.termo)).toEqual(['pneu'])
  })

  it('prosa com fresco fora do catálogo põe o item e avisa que falta o preço', () => {
    const resposta = conversar('vou fazer uma festa com banana')
    expect(resposta.estado.linhas.map((linha) => linha.estado.tipo)).toEqual(['sem_preco'])
    expect(resposta.itensNaoEncontrados).toEqual([])
    // Texto novo (humanizer, 31/12): "Entendi uma parte e coloquei na lista."
    expect(resposta.texto).toContain('coloquei na lista')
    expect(resposta.texto).toContain('sem preço nos mercados que acompanho')
  })

  it('família real sem escolha feita continua entrando como ambígua', () => {
    const resposta = conversar('fralda')
    expect(resposta.estado.linhas.map((linha) => linha.estado.tipo)).toEqual(['ambiguo'])
    expect(resposta.itensNaoEncontrados).toEqual([])
  })
})

describe('item barrado que tem parecido na base', () => {
  // Marca pedida e ausente: o genérico não atende, então o canônico não entra no lugar.
  const resposta = conversar('banana da marca inexistente')

  it('fica fora da lista e oferece produtos reais, sem preço', () => {
    expect(resposta.estado.linhas).toHaveLength(0)
    const [barrado] = resposta.itensNaoEncontrados
    expect(barrado.alternativas.length).toBeGreaterThan(0)
    const nomesReais = new Set(base.produtos.map((produto) => produto.name))
    for (const alternativa of barrado.alternativas) {
      expect(nomesReais.has(alternativa)).toBe(true)
      expect(normalizarTexto(alternativa)).toContain('banana')
      expect(resposta.texto).toContain(alternativa)
    }
    expect(resposta.texto).toMatch(/escolh/i)
    expect(resposta.texto).toMatch(/detalhe/i)
    expect(resposta.texto).not.toContain('R$')
  })

  it('mandar o nome da alternativa põe exatamente aquele produto na lista', () => {
    for (const alternativa of resposta.itensNaoEncontrados[0].alternativas) {
      const { linhas } = conversar(alternativa, resposta.estado, 'm2').estado
      const nomes = linhas.map(({ estado }) =>
        estado.tipo === 'resolvido' ? base.produtoPorId.get(estado.produtoId)?.name : estado.tipo,
      )
      expect(nomes).toEqual([alternativa])
    }
  })
})

describe('genérico que existe entra e explica os tipos', () => {
  it('leite', () => {
    const resposta = conversar('leite')
    expect(resposta.estado.linhas).toHaveLength(1)
    expect(resposta.estado.linhas[0].estado).toMatchObject({ tipo: 'resolvido', padraoEscolhido: true })
    for (const tipo of ['integral', 'desnatado', 'semidesnatado', 'sem lactose']) {
      expect(resposta.texto).toContain(tipo)
    }
    expect(resposta.texto).toMatch(/se quiser/i)
    expect(resposta.texto).not.toContain('R$')
  })

  it('queijo', () => {
    const resposta = conversar('queijo')
    expect(resposta.estado.linhas).toHaveLength(1)
    expect(resposta.estado.linhas[0].estado).toMatchObject({ tipo: 'resolvido', padraoEscolhido: true })
    for (const tipo of ['mussarela', 'parmesão', 'prato']) expect(resposta.texto).toContain(tipo)
    expect(resposta.texto).toMatch(/se quiser/i)
  })

  it.each(['leite', 'queijo', 'arroz', 'café', 'feijão', 'iogurte', '2 leites'])(
    'a troca pelo outro tipo de "%s" funciona',
    (mensagem) => {
      const inicial = conversar(mensagem)
      // Texto novo (humanizer, 31/12): a linha de tipos não traz mais o exemplo
      // “troca … por …” entre aspas; a troca é montada com os tipos da linha.
      const tipos = tiposDisponiveis(base, inicial.estado.linhas[0])
      expect(tipos).not.toBeNull()
      const outroTipo = tipos?.tipos[1]?.split('/')[0] ?? ''
      const sugestao = `troca ${tipos?.pedido} por ${tipos?.nome} ${outroTipo}`
      const trocado = conversar(sugestao, inicial.estado, 'm2')
      expect(trocado.itensNaoEncontrados).toEqual([])
      expect(trocado.estado.linhas).toHaveLength(1)
      expect(trocado.estado.linhas[0].estado).not.toEqual(inicial.estado.linhas[0].estado)
    },
  )

  it('palavra de ligação do nome não vira tipo', () => {
    expect(conversar('iogurte').texto).not.toContain('parcialmente')
    expect(conversar('molho').texto).not.toMatch(/ou para\b/)
  })

  it.each(['leite desnatado', 'arroz tio joão 5kg'])('"%s" já veio com detalhe: não explica', (mensagem) => {
    expect(conversar(mensagem).texto).not.toMatch(/se quiser/i)
  })

  it('não repete a explicação nas mensagens seguintes', () => {
    const comLeite = conversar('leite')
    expect(conversar('sal 1kg', comLeite.estado, 'm2').texto).not.toContain('desnatado')
    expect(conversar('obrigado', comLeite.estado, 'm2').texto).not.toContain('desnatado')
  })
})

it('mudar a quantidade não derruba produto escolhido no toque para um termo sem fresco', () => {
  const bala = base.produtos.find((produto) => produto.name === 'Bala de Banana Oliveira 150g')
  if (!bala) throw new Error('a base não tem mais a Bala de Banana Oliveira 150g')
  const { pedido } = linhaInexistente('banana')
  const escolhido: LinhaMavi['estado'] = {
    tipo: 'resolvido',
    produtoId: bala.id,
    generico: false,
    padraoEscolhido: false,
  }
  const comBala: EstadoMavi = { ...estadoVazio(agora), linhas: [{ pedido, estado: escolhido }] }
  const [linha] = conversar('muda a banana para 3', comBala, 'm2').estado.linhas
  expect(linha.pedido.quantidadeCompra).toBe(3)
  expect(linha.estado).toEqual(escolhido)
})

describe('lista herdada da versão antiga', () => {
  it('na mensagem, tira o que não existe e avisa', () => {
    const resposta = conversar('arroz', comLinhaInexistente('quem te criou'))
    expect(resposta.estado.linhas.map((linha) => linha.estado.tipo)).toEqual(['resolvido'])
    expect(termosDe(resposta.estado)).toEqual(['arroz'])
    expect(resposta.texto).toMatch(/não existe no Mercavel/)
  })

  it('avisa também quando a mensagem é papo', () => {
    const resposta = conversar('obrigado', comLinhaInexistente('quem te criou'))
    expect(resposta.estado.linhas).toHaveLength(0)
    expect(resposta.texto).toMatch(/não existe no Mercavel/)
  })

  it.each<Partial<PedidoConversa>>([
    { acao: 'recalcular' },
    { acao: 'editar_lista', operacao: { tipo: 'mudar_quantidade', linhaId: 'antiga-1', quantidade: 2 } },
    { acao: 'escolher_opcao', escolha: { linhaId: 'outra', produtoId: 'nenhum' } },
  ])('não filtra em $acao', (parcial) => {
    const resposta = pedir({ ...parcial, estado: comLinhaInexistente('quem te criou') })
    expect(termosDe(resposta.estado)).toEqual(['quem te criou'])
  })
})
