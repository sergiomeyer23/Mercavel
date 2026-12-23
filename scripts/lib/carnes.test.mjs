import { describe, expect, it } from 'vitest'
import { corteDe, montarCortes, precoPorKg } from './carnes.mjs'
import { criarClienteVtex } from './vtex.mjs'

const corte = (nome) => {
  const c = corteDe(nome)
  return c && `${c.animal} ${c.corte}`
}

describe('corteDe', () => {
  it('reconhece o corte pelo nome que o mercado usa', () => {
    expect(corte('Alcatra Bovina S/Osso Peça ou Pedaço VÁCUO')).toBe('Boi Alcatra')
    expect(corte('Carne Bov. Alcatra C/Maminha Kg')).toBe('Boi Alcatra')
    expect(corte('Maminha da Alcatra Astra Kg VÁCUO')).toBe('Boi Maminha')
    expect(corte('Carne Moída de Patinho')).toBe('Boi Patinho')
    expect(corte('Carne Moída Bovina 1a Kg')).toBe('Boi Carne moída')
    expect(corte('Carne Suino Costela Suina C/Pele Kg')).toBe('Porco Costela')
    expect(corte('Carne Frango Peito C/Osso Kg')).toBe('Frango Peito com osso')
    expect(corte('Coxa e Sobrecoxa Copacol com Osso')).toBe('Frango Coxa e sobrecoxa')
  })
  it('deixa de fora industrializado, temperado e outros bichos', () => {
    for (const nome of ['Linguiça de Pernil Frimesa', 'Lombo de Bacalhau Salgado Kg', 'Alcatra Suína Pamplona Temperada', 'Costela de Cordeiro Kg', 'Peito de Peru Sadia']) {
      expect(corteDe(nome)).toBeNull()
    }
  })
})

describe('preco por quilo', () => {
  it('na loja com simulacao divide pelo peso da peca; no catalogo ja vem por quilo', () => {
    expect(precoPorKg({ preco: 39.95, multiplicador: 0.5 }, 'festval')).toBe(79.9)
    expect(precoPorKg({ preco: 61.8, multiplicador: 0.25 }, 'muffato')).toBe(61.8)
  })
  it('fica a oferta mais barata de cada mercado, e item sem estoque nao entra', () => {
    const item = (preco, extra = {}) => ({ nome: 'Alcatra Bovina Kg', preco, disponivel: true, medida: 'kg', caminho: '/Açougue/', ...extra })
    const [alcatra] = montarCortes({ muffato: [item(70), item(60)], irani: [item(50, { disponivel: false }), item(65)] })
    expect(alcatra.ofertas.map((o) => [o.mercado, o.precoKg])).toEqual([['muffato', 60], ['irani', 65]])
  })
})

describe('carne sem codigo de barras', () => {
  const { lerProduto } = criarClienteVtex({})
  const produto = (measurementUnit) => ({
    productName: 'Alcatra Bovina Kg',
    items: [{ ean: '14021', itemId: '7', measurementUnit, sellers: [{ commertialOffer: { Price: 60, IsAvailable: true } }] }],
  })
  it('entra marcada quando e vendida por quilo', () => {
    expect(lerProduto(produto('kg'))[0]).toMatchObject({ ean: 'kg-7', semEan: true })
  })
  it('continua fora quando e vendida por unidade', () => {
    expect(lerProduto(produto('un'))).toEqual([])
  })
})
