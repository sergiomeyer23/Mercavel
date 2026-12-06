import { describe, expect, it } from 'vitest'
import { escolherSobrevivente, fundirOfertas, gruposDoMatcher, gruposEstritos } from './fundir.mjs'

describe('escolherSobrevivente', () => {
  it('quem tem EAN ganha do sem-EAN, senão vale o menor id', () => {
    expect(escolherSobrevivente(['b', 'a'], (id) => id === 'b')).toBe('b')
    expect(escolherSobrevivente(['b', 'a'], () => false)).toBe('a')
    expect(escolherSobrevivente(['b', 'a'], () => true)).toBe('a')
  })
})

describe('fundirOfertas', () => {
  const oferta = (preco, disponivel = true) => ({ preco, disponivel })
  it('une os mercados e resolve o compartilhado pelo mais barato com estoque', () => {
    const fundidas = fundirOfertas(
      { irani: oferta(21.9), riviera: oferta(21.99) },
      { atacadao: oferta(29.99), riviera: oferta(24.74) },
    )
    expect(Object.keys(fundidas).sort()).toEqual(['atacadao', 'irani', 'riviera'])
    expect(fundidas.riviera.preco).toBe(21.99)
    expect(fundidas.atacadao.preco).toBe(29.99)
  })
  it('estoque ganha do mais barato sem estoque', () => {
    const fundidas = fundirOfertas({ muffato: oferta(16.5) }, { muffato: oferta(10, false) })
    expect(fundidas.muffato.preco).toBe(16.5)
  })
})

const itemProduto = (mercado, id, nome, marca, tamanho) => ({ mercado, id, nome, marca, tamanho })

describe('gruposDoMatcher', () => {
  const massa5kg = { tipo: 'massa', valor: 5000 }
  it('funde o mesmo produto em mercados diferentes', () => {
    const grupos = gruposDoMatcher([
      itemProduto('irani', 'arroz-a', 'Arroz Itasa 5kg', 'Itasa', massa5kg),
      itemProduto('riviera', 'arroz-a', 'Arroz Itasa 5kg', 'Itasa', massa5kg),
      itemProduto('atacadao', 'arroz-b', 'Arroz Itasa 5kg', 'Itasa', massa5kg),
      itemProduto('festval', 'arroz-b', 'Arroz Itasa 5kg', 'Itasa', massa5kg),
    ])
    expect(grupos).toHaveLength(1)
    expect(grupos[0].sort()).toEqual(['arroz-a', 'arroz-b'])
  })
  it('não funde o par contraditório', () => {
    const grupos = gruposDoMatcher([
      itemProduto('irani', 'tempero-a', 'Tempero Receita Da Casa 450g S/Pimenta', 'Ajinomoto', { tipo: 'massa', valor: 450 }),
      itemProduto('atacadao', 'tempero-b', 'Tempero Receita Da Casa com Pimenta 450g', 'Ajinomoto', { tipo: 'massa', valor: 450 }),
    ])
    expect(grupos).toHaveLength(0)
  })
  it('funde o par que o parse do nome não enxergava (Escova Oral-B 4 un)', () => {
    // '4 u' não parseia no nome; é o tamanho do registro (4 UN) que junta os dois.
    // É a fusão 42 da simulação ao vivo — o doc esperava 41 porque a simulação dele
    // usava só o parse do nome.
    const grupos = gruposDoMatcher([
      itemProduto('muffato', 'escova-a', 'Escova Dental Macia 35 Oral-B Indicator Color Collection 4 Unidades', 'Oral B', {
        tipo: 'unid',
        valor: 4,
      }),
      itemProduto('atacadao', 'escova-a', 'Escova Dental Macia 35 Oral-B Indicator Color Collection 4 Unidades', 'Oral B', {
        tipo: 'unid',
        valor: 4,
      }),
      itemProduto('festval', 'escova-b', 'Escova Dental Macia Oral-B Indicator Color Collection 4 Unidades', 'Oral B', {
        tipo: 'unid',
        valor: 4,
      }),
      itemProduto('muffato', 'escova-b', 'Escova Dental Macia Oral-B Indicator Color Collection 4 Unidades', 'Oral B', {
        tipo: 'unid',
        valor: 4,
      }),
    ])
    expect(grupos).toHaveLength(1)
    expect(grupos[0].sort()).toEqual(['escova-a', 'escova-b'])
  })
  it('não propõe nada com um produto só', () => {
    expect(
      gruposDoMatcher([itemProduto('irani', 'so-um', 'Arroz Itasa 5kg', 'Itasa', massa5kg)]),
    ).toHaveLength(0)
  })
})

describe('gruposEstritos', () => {
  const produto = (id, n, b, q, u) => ({ id, n, b, q, u })
  it('funde gêmeos idênticos (Nívea, Nozes, Intimus)', () => {
    const grupos = gruposEstritos([
      produto('nivea-a', 'NIVEA Desodorante Aerossol Black & White INVISIBLE Clear 200ml', 'Nivea', 200, 'ML'),
      produto('nivea-b', 'NIVEA Desodorante Aerossol Black & White INVISIBLE Clear 200ml', 'Nivea', 200, 'ML'),
      produto('nozes-a', 'Nozes sem casca La Violetera 100g', 'La Violetera', 100, 'G'),
      produto('nozes-b', 'Nozes sem Casca La Violetera 100g', 'La Violetera', 100, 'G'),
      produto('intimus-a', 'Absorvente Interno Intimus Super Caixa 8 Unidades', 'Intimus', 8, 'UN'),
      produto('intimus-b', 'Absorvente Interno Intimus Super Caixa 8 Unidades', 'Intimus', 8, 'UN'),
    ])
    expect(grupos).toHaveLength(3)
    expect(grupos.every((g) => g.motivo === null)).toBe(true)
    expect(grupos.map((g) => g.ids.sort()).sort()).toEqual([
      ['intimus-a', 'intimus-b'],
      ['nivea-a', 'nivea-b'],
      ['nozes-a', 'nozes-b'],
    ])
  })
  it('não funde nomes parecidos mas diferentes nem tamanhos diferentes', () => {
    expect(
      gruposEstritos([
        produto('a', 'Arroz Itasa 5kg', 'Itasa', 5, 'KG'),
        produto('b', 'Arroz Itasa 1kg', 'Itasa', 1, 'KG'),
        produto('c', 'Arroz Tio João 5kg', 'Tio João', 5, 'KG'),
      ]),
    ).toHaveLength(0)
  })
})
