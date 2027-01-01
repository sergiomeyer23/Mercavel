import { describe, expect, it } from 'vitest'
import { comContexto, CONTEXTO_PADRAO } from './contexto'
import { estadoVazio, type EstadoMavi } from './contratos'
import { criarBaseFixture } from './fixtures'
import { planejar } from './interpretador'
import type { ItemParser } from './contratos'

const base = criarBaseFixture()
const vazio = estadoVazio(new Date('2026-12-31T12:00:00.000Z'))
const plano = (mensagem: string, estado: EstadoMavi = vazio) => planejar(mensagem, estado, base)

const frango: ItemParser = {
  termo: 'coracao de frango',
  quantidadeCompra: 1,
  unidadeCompra: 'kg',
  marca: null,
  tamanhoEmbalagem: null,
  restricoes: [],
  confianca: 1,
}
const comOcasiao = comContexto(vazio, {
  ...CONTEXTO_PADRAO,
  ocasiaoPendente: { ocasiao: 'churrasco', pessoas: 5 },
})
const comProposta = comContexto(comOcasiao, {
  ...CONTEXTO_PADRAO,
  ocasiaoPendente: { ocasiao: 'churrasco', pessoas: 5 },
  propostaPendente: { rotulos: ['1 kg de coração de frango'], itens: [frango] },
})

describe('a. desfazer', () => {
  it.each(['desfaz', 'Desfaz a última alteração.', 'volta como estava antes', 'pode voltar', 'volta atrás'])(
    '%s',
    (frase) => expect(plano(frase)).toEqual([{ tipo: 'desfazer' }]),
  )
})

describe('b. resposta à ocasião pendente', () => {
  it.each([
    ['Econômica.', 'economica'],
    ['pode ser simples', 'economica'],
    ['caprichada', 'caprichada'],
  ])('estilo "%s"', (frase, estilo) => {
    expect(plano(frase, comOcasiao)).toEqual([{ tipo: 'ocasiao', ocasiao: 'churrasco', pessoas: 5, estilo }])
  })

  it.each(['sim', 'pode', 'pode montar', 'monta aí', 'isso', 'fechado', 'bora'])('confirma com "%s"', (frase) => {
    expect(plano(frase, comProposta)).toEqual([{ tipo: 'adicionar', itens: [frango] }])
  })

  it('recusa não adiciona nada', () => {
    expect(plano('não', comProposta)).toEqual([{ tipo: 'papo', subtipo: 'recusa_proposta' }])
  })

  it('sem pendência, "sim" e "econômica" seguem o fluxo antigo', () => {
    expect(plano('sim')).toBeNull()
    expect(plano('econômica')).toBeNull()
  })
})

describe('c. ocasião nova', () => {
  it.each([
    ['Quero fazer um churrasco para cinco pessoas.', 'churrasco', 5],
    ['Monta um café da manhã para quatro pessoas.', 'cafe_da_manha', 4],
    ['vou fazer uma festa de aniversário pra 10 pessoas, me ajuda?', 'festa', 10],
    ['o que você sugere pra compra da semana?', 'semana', null],
  ])('%s', (frase, ocasiao, pessoas) => {
    expect(plano(frase)).toEqual([{ tipo: 'ocasiao', ocasiao, pessoas }])
  })

  it('com estilo na frase vai direto para a proposta', () => {
    expect(plano('monta um churrasco econômico pra 6 pessoas')).toEqual([
      { tipo: 'ocasiao', ocasiao: 'churrasco', pessoas: 6, estilo: 'economica' },
    ])
  })

  it.each(['carvão para churrasco', 'vou fazer uma festa com banana', 'bolo de aniversário'])(
    'produto citado não vira ocasião: %s',
    (frase) => expect(plano(frase)).toBeNull(),
  )
})

describe('d. orçamento', () => {
  it.each([
    ['monta uma lista com R$ 200: arroz, feijão e café', 20000],
    ['tenho 200 reais: arroz, feijão e café', 20000],
    ['tenho R$ 1.200,50 pra comprar arroz, feijão e café', 120050],
  ])('%s', (frase, tetoCentavos) => {
    const [acao] = plano(frase) ?? []
    expect(acao).toMatchObject({ tipo: 'orcamento', tetoCentavos })
    expect(acao.tipo === 'orcamento' ? acao.itens.map((i) => i.termo) : []).toEqual(['arroz', 'feijao', 'cafe'])
  })

  it('valor sem item, ou pergunta com valor, não é orçamento', () => {
    expect(plano('tenho 200 reais')).toBeNull()
    expect(plano('quanto custa o arroz de R$ 20?')).toBeNull()
  })
})

describe('e. categorias', () => {
  it('pergunta pelas categorias', () => {
    expect(plano('Quais categorias vocês têm?')).toEqual([{ tipo: 'categorias' }])
  })
})

describe('f. existência', () => {
  it.each([
    ['Vocês vendem pia?', ['pia']],
    ['tem café??', ['café']],
    ['vc tem detergente?', ['detergente']],
    ['oi, vocês têm arroz e feijão?', ['arroz', 'feijão']],
  ])('%s', (frase, termos) => {
    expect(plano(frase)).toEqual(termos.map((termo) => ({ tipo: 'buscar', termo })))
  })

  it('FAQ e "tem que" não são busca', () => {
    expect(plano('vocês têm entrega?')).toBeNull()
    expect(plano('tem que ter arroz')).toBeNull()
  })
})

describe('g. total com mercado', () => {
  it.each([
    ['E no Festval?', 'Festval'],
    ['quanto fica no mercado barato?', 'barato'],
    ['no Barato?', 'Barato'],
  ])('%s', (frase, mercadoNome) => expect(plano(frase)).toEqual([{ tipo: 'total', mercadoNome }]))

  it('"no total" não é mercado, e "no" solto só vale para mercado da base', () => {
    expect(plano('quanto fica no total?')).toBeNull()
    expect(plano('no domingo')).toBeNull()
  })
})

describe('h. referência pura', () => {
  it.each(['tira esse', 'tira isso', 'pode tirar aquele'])('%s', (frase) =>
    expect(plano(frase)).toEqual([{ tipo: 'remover', referencia: { tipo: 'ultimo' } }]),
  )

  it.each([
    ['coloca mais dois', 2],
    ['bota mais 3', 3],
  ])('%s', (frase, delta) =>
    expect(plano(frase)).toEqual([{ tipo: 'mudar_quantidade', referencia: { tipo: 'ultimo' }, delta }]),
  )

  it('com produto depois do número, segue o fluxo antigo', () => {
    expect(plano('coloca mais um leite')).toBeNull()
    expect(plano('Tira da lista.')).toBeNull()
  })
})

describe('i. multi-ação', () => {
  it('tira, coloca e compara', () => {
    expect(plano('Tira o café, coloca dois leites e vê onde fica mais barato.')).toMatchObject([
      { tipo: 'remover', referencia: { tipo: 'termo', termo: 'cafe' } },
      { tipo: 'adicionar', itens: [{ termo: 'leites', quantidadeCompra: 2 }] },
      { tipo: 'total' },
    ])
  })

  it('verbo mais fecho de conta', () => {
    expect(plano('coloca 1 café e fecha a conta')).toMatchObject([{ tipo: 'adicionar' }, { tipo: 'total' }])
  })

  it('lista dentro da ação continua inteira, com "água e sal" junto', () => {
    const [remover, adicionar] = plano('tira o leite, coloca arroz, biscoito água e sal e 1,5 kg de picanha') ?? []
    expect(remover).toMatchObject({ tipo: 'remover' })
    expect(adicionar).toMatchObject({
      tipo: 'adicionar',
      itens: [{ termo: 'arroz' }, { termo: 'biscoito agua e sal' }, { termo: 'picanha', quantidadeCompra: 1.5 }],
    })
  })

  it.each([
    'arroz e feijão',
    'coloca arroz e feijão',
    'coloca arroz e coloca leite',
    'arroz, não quero café',
    'tira manchas e arroz',
  ])('não é multi-ação: %s', (frase) => expect(plano(frase)).toBeNull())

  it.each([
    'coloca arroz e tira',
    'tira o leite e coloca arroz, não quero café',
    'tira o leite e muda a picanha pra 3 kg',
  ])('segmento duvidoso devolve a frase inteira ao fluxo antigo: %s', (frase) =>
    expect(plano(frase)).toBeNull(),
  )
})

it('nome exato de produto nunca é interceptado', () => {
  expect(plano('Biscoito Recheado Chocolate 130g')).toBeNull()
})
