import { describe, expect, it } from 'vitest'
import { dividirCesta } from './cestaOtimizada'
import type { Oferta } from './cestaOtimizada'
import { linkWhatsAppCesta, textoCompartilharCesta } from './compartilhar'
import { brl } from './utils'

// exemplo inventado só pro teste (não são preços da base)
const nomes: Record<string, string> = {
  arroz: 'Arroz Prato Fino 5kg',
  leite: 'Leite Integral 1L',
  cafe: 'Café Torrado 500g',
  feijao: 'Feijão Carioca 1kg',
}
const mercados: Record<string, string> = { a: 'Muffato', b: 'Atacadão' }
const nomeDoProduto = (id: string) => nomes[id] ?? id
const nomeDoMercado = (id: string) => mercados[id] ?? id

const tabela: Record<string, Oferta[]> = {
  arroz: [
    { marketId: 'a', price: 20 },
    { marketId: 'b', price: 25 },
  ],
  leite: [
    { marketId: 'a', price: 6 },
    { marketId: 'b', price: 4.5 },
  ],
  cafe: [
    { marketId: 'a', price: 15 },
    { marketId: 'b', price: 15 },
  ],
}
const ofertas = (id: string) => tabela[id] ?? []

describe('textoCompartilharCesta', () => {
  it('monta uma linha por item com o mercado mais barato, o total, a economia e o link', () => {
    const dividida = dividirCesta(
      [
        { productId: 'arroz', qtd: 1 },
        { productId: 'leite', qtd: 4 },
        { productId: 'cafe', qtd: 1 },
      ],
      ofertas,
      ['a', 'b'],
    )
    expect(textoCompartilharCesta(dividida, nomeDoProduto, nomeDoMercado)).toBe(
      [
        'Minha cesta no Mercavel 🧺',
        `4× Leite Integral 1L — Atacadão ${brl(18)}`,
        `Café Torrado 500g — Atacadão ${brl(15)}`,
        `Arroz Prato Fino 5kg — Muffato ${brl(20)}`,
        `Total: ${brl(53)}`,
        `Economizei ${brl(5)} em relação a comprar tudo no Atacadão`,
        'https://mercavel.vercel.app',
      ].join('\n'),
    )
  })

  it('sem economia, não inventa economia', () => {
    const dividida = dividirCesta([{ productId: 'arroz', qtd: 1 }], ofertas, ['a'])
    const texto = textoCompartilharCesta(dividida, nomeDoProduto, nomeDoMercado)
    expect(texto).toBe(
      [
        'Minha cesta no Mercavel 🧺',
        `Arroz Prato Fino 5kg — Muffato ${brl(20)}`,
        `Total: ${brl(20)}`,
        'https://mercavel.vercel.app',
      ].join('\n'),
    )
    expect(texto).not.toContain('Economizei')
  })

  it('avisa os itens sem preço em nenhum mercado', () => {
    const dividida = dividirCesta(
      [
        { productId: 'arroz', qtd: 1 },
        { productId: 'feijao', qtd: 1 },
      ],
      (id) => (id === 'arroz' ? [{ marketId: 'a', price: 20 }] : []),
      ['a', 'b'],
    )
    expect(textoCompartilharCesta(dividida, nomeDoProduto, nomeDoMercado)).toBe(
      [
        'Minha cesta no Mercavel 🧺',
        `Arroz Prato Fino 5kg — Muffato ${brl(20)}`,
        `Total: ${brl(20)}`,
        'sem preço em nenhum mercado: Feijão Carioca 1kg',
        'https://mercavel.vercel.app',
      ].join('\n'),
    )
  })

  it('cesta sem nenhum preço não tem o que compartilhar', () => {
    const dividida = dividirCesta([], ofertas, ['a', 'b'])
    expect(textoCompartilharCesta(dividida, nomeDoProduto, nomeDoMercado)).toBe('')
    expect(linkWhatsAppCesta(dividida, nomeDoProduto, nomeDoMercado)).toBe('')
  })

  it('o link do WhatsApp leva o texto codificado', () => {
    const dividida = dividirCesta([{ productId: 'arroz', qtd: 2 }], ofertas, ['a', 'b'])
    const link = linkWhatsAppCesta(dividida, nomeDoProduto, nomeDoMercado)
    expect(link.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(link.slice('https://wa.me/?text='.length))).toBe(
      textoCompartilharCesta(dividida, nomeDoProduto, nomeDoMercado),
    )
    expect(link).toContain('2%C3%97%20Arroz')
  })
})
