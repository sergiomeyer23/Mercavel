import { describe, expect, it } from 'vitest'
import { separarNomeMedida } from './rotulo-item-lista'

describe('separarNomeMedida', () => {
  it('separa peso e volume escritos com ou sem espaço', () => {
    expect(separarNomeMedida('Café em pó 500 g')).toEqual({ nome: 'Café em pó', medida: '500 g' })
    expect(separarNomeMedida('Abacaxi em Calda Tozzi 400g')).toEqual({
      nome: 'Abacaxi em Calda Tozzi',
      medida: '400 g',
    })
    expect(separarNomeMedida('Leite integral 1 L')).toEqual({ nome: 'Leite integral', medida: '1 L' })
    expect(separarNomeMedida('Óleo de soja 900 ml')).toEqual({ nome: 'Óleo de soja', medida: '900 ml' })
  })

  it('preserva números que fazem parte do nome e separa a medida final', () => {
    expect(separarNomeMedida('Arroz branco tipo 1 5 kg')).toEqual({
      nome: 'Arroz branco tipo 1',
      medida: '5 kg',
    })
  })

  it('normaliza contagem para un', () => {
    expect(separarNomeMedida('Ovos 12 un')).toEqual({ nome: 'Ovos', medida: '12 un' })
    expect(separarNomeMedida('Absorvente Pacote 32 Unidades')).toEqual({
      nome: 'Absorvente Pacote',
      medida: '32 un',
    })
  })

  it('mantém inteiro o rótulo sem medida final', () => {
    expect(separarNomeMedida('Banana')).toEqual({ nome: 'Banana', medida: null })
    expect(separarNomeMedida('Fralda M')).toEqual({ nome: 'Fralda M', medida: null })
  })
})
