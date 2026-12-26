import { describe, expect, it } from 'vitest'
import { dividirCesta } from './cestaOtimizada'
import type { Oferta } from './cestaOtimizada'
import { linkAchadoCombustivel, linkAchadoFarmacia, linkAchadoProduto, linkWhatsAppCesta, linkWhatsAppDiferenca, textoCompartilharCesta } from './compartilhar'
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
        'Minha lista no Mercavel 🧺',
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
        'Minha lista no Mercavel 🧺',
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
        'Minha lista no Mercavel 🧺',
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

describe('compartilhar um achado', () => {
  const texto = (link: string) => decodeURIComponent(link.replace('https://wa.me/?text=', ''))

  it('produto: menor preço, diferença para o mais caro e link da página', () => {
    const t = texto(
      linkAchadoProduto({
        id: 'arroz-1',
        nome: 'Arroz Prato Fino 5kg',
        menor: { mercado: 'Muffato', preco: 30.9, dataColeta: '2026-12-06T10:00:00Z' },
        maior: { mercado: 'Festval', preco: 38.99 },
      }),
    )
    expect(t).toContain('Arroz Prato Fino 5kg: R$')
    expect(t).toContain('no Muffato')
    expect(t).toContain('a menos que no Festval')
    expect(t).toContain('coleta de 06/12')
    expect(t).toContain('https://mercavel.vercel.app/produto/arroz-1')
  })

  it('produto com um preço só não inventa comparação', () => {
    const t = texto(linkAchadoProduto({ id: 'x', nome: 'X', menor: { mercado: 'Irani', preco: 5, dataColeta: '2026-12-06' } }))
    expect(t).not.toContain('a menos')
  })

  it('combustível: preço por unidade, abaixo da média só quando existe', () => {
    const base = { combustivel: 'GASOLINA COMUM', unidade: 'litro', preco: 6.17, posto: 'Posto A', dataColeta: '2026-12-01' }
    expect(texto(linkAchadoCombustivel({ ...base, abaixoDaMedia: 0.28 }))).toContain('abaixo da média dos postos de Cascavel')
    const sem = texto(linkAchadoCombustivel({ ...base, abaixoDaMedia: 0 }))
    expect(sem).not.toContain('abaixo da média')
    expect(sem).toContain('por litro')
    expect(sem).toContain('https://mercavel.vercel.app/bomba')
  })

  it('farmácia: preço, rede e busca do remédio no link', () => {
    const t = texto(linkAchadoFarmacia({ nome: '20Bi 10Cps', farmacia: 'Pague Menos', preco: 106.99, dataColeta: '2026-12-07' }))
    expect(t).toContain('na Pague Menos')
    expect(t).toContain('/medivel?q=20Bi%2010Cps')
  })
})

describe('achado com preço de clube', () => {
  it('diz o clube, que exige cadastro e o preço sem clube', () => {
    const link = linkAchadoProduto({
      id: 'wafer',
      nome: 'Wafer Bauducco',
      menor: { mercado: 'Riviera', preco: 3.49, dataColeta: '2026-12-20', clube: 'Clube Riviera', precoNormal: 4.79 },
    })
    const texto = decodeURIComponent(link).replaceAll('\u00a0', ' ')
    expect(texto).toContain('R$ 3,49 no Riviera com o Clube Riviera (exige cadastro, R$ 4,79 sem clube)')
  })
})

describe('linkWhatsAppDiferenca', () => {
  it('gera texto pronto da home sem número inventado', () => {
    const link = linkWhatsAppDiferenca('azeite-1')
    expect(decodeURIComponent(link.replace('https://wa.me/?text=', ''))).toBe(
      'Olha a diferença de preço disso aqui em Cascavel: https://mercavel.vercel.app/produto/azeite-1',
    )
  })
})
