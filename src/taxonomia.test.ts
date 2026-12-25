import { describe, expect, it } from 'vitest'
import { classificar, TIPOS } from './taxonomia'

const tipo = (name: string, categoryId = 'cat-outros') => classificar({ name, categoryId }).nome

describe('classificar', () => {
  it('café: só é café em pó o que é café em pó', () => {
    expect(tipo('Café Melitta 500g Tradicional')).toBe('Café em pó')
    expect(tipo('Café Torrado e Moído Tradicional Pilão 500g')).toBe('Café em pó')
    expect(tipo('Café Solúvel Pilão 100g')).toBe('Café solúvel')
    expect(tipo('Café em Cápsula Espresso Colômbia Lor')).toBe('Cápsulas de café')
    expect(tipo('Café com Leite Nescafé 300g')).toBe('Cappuccino e café com leite')
    expect(tipo('Bebida Láctea UHT Café com Leite Pingado')).toBe('Bebida láctea')
    expect(tipo('Achocolatado em Pó Nescafé')).toBe('Achocolatado')
    expect(tipo('Shampoo com Cafeína Café Verde 300ml')).toBe('Shampoo')
    expect(tipo('NIVEA Sabonete em Barra Café 85g')).toBe('Sabonetes')
  })

  it('arroz, leite e detergente', () => {
    expect(tipo('Arroz Parboilizado Tio João 5kg')).toBe('Arroz parboilizado')
    expect(tipo('Arroz Carreteiro Seara Panelinha 300g')).toBe('Pratos prontos')
    expect(tipo('Leite UHT Tirol Integral 1L')).toBe('Leite integral')
    expect(tipo('Leite em Pó Ninho 380g Integral')).toBe('Leite em pó')
    expect(tipo('Leite Condensado Frimesa 395g')).toBe('Leite condensado')
    expect(tipo('Leite de Coco Sococo 200ml')).toBe('Leite de coco')
    expect(tipo('Detergente Ypê Neutro 500ml')).toBe('Lava-louças')
    expect(tipo('Detergente Sanitário Gel Adesivo Marine')).toBe('Limpadores')
    expect(tipo('Água Mineral Crystal sem Gás 500ml')).toBe('Água mineral')
    expect(tipo('Água Mineral Sferriê com Gás 1,5L')).toBe('Água com gás')
  })

  it('o que não reconhece fica em Outros, na categoria do mercado', () => {
    expect(classificar({ name: 'Caneta Bic 3 un', categoryId: 'cat-outros' })).toEqual({
      id: 'outros-cat-outros',
      nome: 'Outros',
      categoriaId: 'cat-outros',
      generico: false,
    })
  })

  it('ids de tipo são únicos e cabem no link compartilhado', () => {
    expect(new Set(TIPOS.map((t) => t.id)).size).toBe(TIPOS.length)
    expect(TIPOS.every((t) => /^[a-z0-9-]+$/.test(t.id))).toBe(true)
  })
})
