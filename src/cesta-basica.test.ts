import { describe, expect, it } from 'vitest'
import { escolherCestaBasica, grupoDaCesta } from './cesta-basica'
import { ordenacoesDaHome } from './diferencas-home'
import type { DiferencaPortal } from './resumo-portal'

function item(nome: string, menor: number, maior: number): DiferencaPortal {
  const preco = (valor: number) => ({
    preco: valor,
    mercado: 'M',
    coleta: '01/01',
    coletadoEm: '2027-01-01T17:32:22.339Z',
  })
  return {
    id: nome,
    nome,
    imagem: null,
    categoria: 'cat-mercearia',
    subcategoria: null,
    menor: preco(menor),
    maior: preco(maior),
    diferenca: Math.round((maior - menor) * 100) / 100,
  }
}

describe('grupoDaCesta', () => {
  it.each([
    ['Arroz Branco Prato Fino Tipo 1 5Kg', 'arroz'],
    ['Feijão carioca Caldo Bom Tipo 1Kg Ouro', 'feijao'],
    ['Café Torrado e Moído a Vácuo Tradicional 3 Corações Pacote 500g', 'cafe'],
    ['Leite Lv Tirol 1l Tp Integral', 'leite'],
    ['Óleo de Soja Liza 900ml', 'oleo'],
    ['Acucar Refinado Alto Alegre 5kg', 'acucar'],
    ['Farinha de Trigo Anaconda 1kg', 'farinha-trigo'],
    ['Macarrão Renata com Ovos Ave Maria 500g', 'macarrao'],
    ['Sal Cisne Refinado 1kg', 'sal'],
    ['Margarina Qualy Cremosa com Sal 500g', 'margarina'],
    ['Margarina Qualy Cremosa sem Sal 500g', 'margarina'],
    ['Molho de Tomate Pomarola Tradicional Sachê 300g', 'molho-tomate'],
    ['Fubá Fino Sinhá 1kg', 'fuba'],
  ])('%s é de cesta', (nome, grupo) => {
    expect(grupoDaCesta(nome)?.id).toBe(grupo)
  })

  it.each([
    'Whisky Escocês Blended Gold Label Reserve Johnnie Walker Garrafa 750ml',
    'Sal Rosa do Himalaia Fino BR Spices Salt Selection 1kg',
    'Macarrão Oriental Karui sem Glúten 500g',
    'Macarrão de Sêmola de Trigo Duro Spaghetti 5 Barilla Classic Caixa 500g',
    'Arroz Japonês Nikkoh Tipo 1 5kg',
    'Café Gourmet 3 Corações Espírito Santo 250g',
    'Açúcar Cristal Native Orgânico 1Kg',
    'Leite em Pó Ninho Integral Lata 380g',
    'Leite Fermentado Activia Integral Morango 1L',
    'Arroz Branco Prato Fino Tipo 1 15kg',
    'Óleo de Coco Sococo Extra virgem 200ml',
  ])('%s fica fora', (nome) => {
    expect(grupoDaCesta(nome)).toBeNull()
  })

  it.each([
    'Creme Vegetal com Sal 500g',
    'Margarina Creme Vegetal com Sal 500g',
    'Margarina Premium com Sal 500g',
    'Margarina Becel Original com Sal 500g',
    'Margarina com sal Qualy aéra pote 500g',
  ])('creme vegetal funcional ou premium não é margarina comum: %s', (nome) => {
    expect(grupoDaCesta(nome)).toBeNull()
  })
})

describe('escolherCestaBasica', () => {
  it('um por grupo, na ordem de economia em reais; grupo sem diferença é pulado', () => {
    const cesta = escolherCestaBasica([
      item('Café A 500g', 20, 28),
      item('Café B 500g', 20, 27),
      item('Whisky 1l', 100, 200),
      item('Arroz A 5kg', 20, 30),
      item('Óleo de Soja A 900ml', 7, 8),
    ])
    expect(cesta.map((i) => i.nome)).toEqual(['Arroz A 5kg', 'Café A 500g', 'Óleo de Soja A 900ml'])
  })

  it('empate em reais: vence a maior economia percentual', () => {
    const cesta = escolherCestaBasica([item('Arroz A 5kg', 21.9, 29.9), item('Café A 500g', 16.9, 24.9)])
    expect(cesta.map((i) => i.nome)).toEqual(['Café A 500g', 'Arroz A 5kg'])
  })
})

describe('ordenacoesDaHome', () => {
  const diferencas = [
    item('Whisky 1l', 100, 200),
    item('Refresco em Pó 18g', 0.59, 0.69),
    item('Arroz A 5kg', 20, 30),
    item('Óleo de Soja A 900ml', 7, 8),
  ]

  it('maior diferença usa o catálogo inteiro', () => {
    expect(ordenacoesDaHome(diferencas, 2)['maior-diferenca'].map((i) => i.nome)).toEqual([
      'Whisky 1l',
      'Arroz A 5kg',
    ])
  })

  it('menor preço ordena só dentro da cesta', () => {
    expect(ordenacoesDaHome(diferencas, 4)['menor-preco'].map((i) => i.nome)).toEqual([
      'Óleo de Soja A 900ml',
      'Arroz A 5kg',
    ])
  })
})
