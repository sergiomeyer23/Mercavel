import { describe, expect, it } from 'vitest'
import { acharCanonico, chaveCanonica, PRODUTOS_CANONICOS } from './produtos-canonicos'

const COBERTURA_MINIMA_DE_FRESCOS = [
  'banana',
  'maçã',
  'alho',
  'cenoura',
  'mamão',
  'abacaxi',
  'batata doce',
  'batata',
  'cebola',
  'tomate',
  'laranja',
  'limão',
  'manga',
  'melancia',
  'uva',
  'pera',
  'abacate',
  'mandioca',
  'aipim',
  'abóbora',
  'beterraba',
  'couve',
  'alface',
  'cheiro-verde',
  'pimentão',
  'chuchu',
  'inhame',
  'cará',
  'gengibre',
]

describe('dataset de produtos canônicos', () => {
  it('fica entre 120 e 300 produtos, com nome único', () => {
    const nomes = PRODUTOS_CANONICOS.map(({ nome }) => nome)
    expect(nomes.length).toBeGreaterThanOrEqual(120)
    expect(nomes.length).toBeLessThanOrEqual(300)
    expect(new Set(nomes).size).toBe(nomes.length)
  })

  it('nenhum nome, sinônimo ou tipo aponta para dois produtos', () => {
    const donos = new Map<string, Set<string>>()
    for (const { nome, sinonimos, tipos } of PRODUTOS_CANONICOS) {
      const doTipo = tipos.flatMap((tipo) => tipo.split('/').map((variante) => `${nome} ${variante}`))
      for (const texto of [nome, ...sinonimos, ...doTipo]) {
        const chave = chaveCanonica(texto)
        donos.set(chave, (donos.get(chave) ?? new Set()).add(nome))
      }
    }
    const repetidas = [...donos]
      .filter(([, nomes]) => nomes.size > 1)
      .map(([chave, nomes]) => [chave, ...nomes])
    expect(repetidas).toEqual([])
  })

  it.each(COBERTURA_MINIMA_DE_FRESCOS)('fresco obrigatório: %s', (termo) => {
    expect(acharCanonico(termo)?.produto.fresco).toBe(true)
  })

  it.each([
    ['banana caturra', 'Banana', 'nanica/caturra'],
    ['bananas pratas', 'Banana', 'prata'],
    ['maçã verde', 'Maçã', 'argentina/verde'],
    ['vina', 'Salsicha', null],
    ['macaxeira', 'Mandioca', null],
    ['bergamota', 'Tangerina', null],
    ['mexerica', 'Tangerina', null],
    ['limões', 'Limão', null],
    ['dois maços de coentro'.replace('dois ', ''), 'Coentro', null],
    ['pé de alface', 'Alface', null],
    ['cebola grande', 'Cebola', null],
    ['tomate bem maduro', 'Tomate', null],
  ])('"%s" é %s (tipo %s)', (termo, nome, variante) => {
    const achado = acharCanonico(termo)
    expect([achado?.produto.nome, achado?.variante]).toEqual([nome, variante])
  })

  it.each([
    'quem te criou',
    'pneu',
    'furadeira',
    'banana de unicórnio',
    'chocolate de dubai',
    'iogurte de maçã',
    'doce de banana',
    'de',
    '',
  ])('"%s" não é produto canônico', (termo) => {
    expect(acharCanonico(termo)).toBeNull()
  })

  it('"cara" sem acento é vocativo, não o tubérculo', () => {
    expect(acharCanonico('cara', 'cara')).toBeNull()
    expect(acharCanonico('cara', 'Cará')?.produto.nome).toBe('Cará')
  })
})
