import { describe, expect, it } from 'vitest'
import { tabelaNutricionalDe } from './nutricao'

// respostas reais da API do Open Food Facts, coletadas em 06/12/2026
describe('tabelaNutricionalDe', () => {
  it('lê a tabela completa do arroz Prato Fino', () => {
    const tabela = tabelaNutricionalDe(
      {
        status: 1,
        product: {
          product_name: 'Arroz Prato Fino Branco 5 Kg',
          nutriscore_grade: 'b',
          nutriments: {
            'energy-kcal_100g': 360,
            fat_100g: 0.6,
            'saturated-fat_100g': 0.2,
            carbohydrates_100g: 80,
            sugars_100g: 0,
            proteins_100g: 6,
            salt_100g: 0,
            fiber_100g: 1,
            sodium_100g: 0,
          },
        },
      },
      '7896290300011',
    )
    expect(tabela?.nota).toBe('b')
    expect(tabela?.urlFonte).toBe('https://world.openfoodfacts.org/product/7896290300011')
    const valores = Object.fromEntries(tabela!.nutrientes.map((n) => [n.rotulo, n.valor]))
    expect(valores['Valor energético']).toBe(360)
    expect(valores['Carboidratos']).toBe(80)
    expect(valores['Proteínas']).toBe(6)
  })
  it('nota desconhecida vira null, mas a tabela continua', () => {
    const tabela = tabelaNutricionalDe(
      {
        status: 1,
        product: {
          product_name: 'Achocolatado em Pó',
          nutriscore_grade: 'unknown',
          nutriments: { 'energy-kcal_100g': 375, sugars_100g: 85 },
        },
      },
      '7892840819507',
    )
    expect(tabela?.nota).toBeNull()
    expect(tabela?.nutrientes).toHaveLength(2)
  })
  it('produto existe mas sem valores vira null', () => {
    const tabela = tabelaNutricionalDe(
      {
        status: 1,
        product: {
          product_name: 'Achocolatado em pó Nescau',
          nutriscore_grade: 'e',
          nutriments: {
            'energy-kcal_100g': null,
            fat_100g: null,
            carbohydrates_100g: null,
          },
        },
      },
      '7891000412855',
    )
    expect(tabela).toBeNull()
  })
  it('produto não encontrado vira null', () => {
    expect(tabelaNutricionalDe({ status: 0, status_verbose: 'product not found' }, '0000000000000')).toBeNull()
    expect(tabelaNutricionalDe(null, '0000000000000')).toBeNull()
  })
  it('sem kcal, converte a energia de kJ', () => {
    const tabela = tabelaNutricionalDe(
      { status: 1, product: { nutriments: { energy_100g: 1500, proteins_100g: 5 } } },
      '7890000000000',
    )
    expect(tabela?.nutrientes[0]).toEqual({ rotulo: 'Valor energético', valor: 359, unidade: 'kcal' })
  })
})
