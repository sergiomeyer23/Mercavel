import type { Posto } from '../postos'
import type { Market, Price, Product } from '../types'
import { criarBaseMavi, type BaseMavi } from './base'

// Base pequena e congelada para testes/evals determinísticos. Não é importada
// pela rota de produção; serve para provar matching, total e fallback sem
// depender da coleta do dia.

const mercado = (id: string, shortName: string): Market => ({
  id,
  name: shortName,
  shortName,
  slug: id,
  city: 'Cascavel',
  state: 'PR',
  website: null,
  onlineShoppingAvailable: true,
  logo: null,
  cor: '#0a7a42',
})

const produto = (
  id: string,
  name: string,
  brand: string,
  quantity: number,
  quantityUnit: string,
  categoryId = 'cat-mercearia',
): Product => ({
  id,
  name,
  brand,
  ean: null,
  unit: `${quantity} ${quantityUnit}`,
  quantity,
  quantityUnit,
  categoryId,
})

const preco = (
  productId: string,
  marketId: string,
  price: number,
  collectedAt = '2026-12-29T12:00:00.000Z',
  availability: Price['availability'] = 'IN_STOCK',
  club?: Price['club'],
): Price => ({
  id: `${marketId}--${productId}`,
  productId,
  marketId,
  price,
  ...(club ? { club } : {}),
  priceType: 'ONLINE',
  collectedAt,
  source: `site do ${marketId}`,
  sourceUrl: `https://example.com/${marketId}/${productId}`,
  availability,
  marketOriginalCategory: null,
  marketEan: null,
  marketProductName: null,
  marketBrand: null,
})

const posto = (nome: string, preco: number): Posto => ({
  nome,
  bandeira: 'BRANCA',
  endereco: 'AVENIDA BRASIL, 100',
  bairro: 'CENTRO',
  combustivel: 'GASOLINA COMUM',
  preco,
  dataColeta: '2026-12-01',
})

export function criarBaseFixture(): BaseMavi {
  const mercados = [
    mercado('completo', 'Completo'),
    mercado('barato', 'Barato'),
    mercado('parcial', 'Parcial'),
  ]
  const produtos = [
    produto('arroz-camil-5kg', 'Arroz Branco Camil 5kg', 'Camil', 5, 'kg'),
    produto('arroz-tio-joao-5kg', 'Arroz Branco Tio João 5kg', 'Tio João', 5, 'kg'),
    produto('arroz-parboilizado-5kg', 'Arroz Parboilizado Camil 5kg', 'Camil', 5, 'kg'),
    produto('feijao-carioca-1kg', 'Feijão Carioca Camil 1kg', 'Camil', 1, 'kg'),
    produto('cafe-pilao-500g', 'Café Pilão Torrado e Moído 500g', 'Pilão', 500, 'g'),
    produto('cafe-soluvel-100g', 'Café Solúvel Nescafé 100g', 'Nescafé', 100, 'g'),
    produto('bebida-lactea-cafe', 'Bebida Láctea Sabor Café 200ml', 'Marca', 200, 'ml', 'cat-laticinios'),
    produto('leite-integral-1l', 'Leite Integral Italac 1l', 'Italac', 1, 'l', 'cat-laticinios'),
    produto('leite-desnatado-1l', 'Leite Desnatado Italac 1l', 'Italac', 1, 'l', 'cat-laticinios'),
    produto('leite-sem-lactose-1l', 'Leite Sem Lactose Italac 1l', 'Italac', 1, 'l', 'cat-laticinios'),
    produto('detergente-ype-500ml', 'Detergente Ypê Neutro 500ml', 'Ypê', 500, 'ml', 'cat-limpeza'),
    produto('fralda-m', 'Fralda Pampers Confort Sec M 32un', 'Pampers', 32, 'un', 'cat-higiene'),
    produto('fralda-g', 'Fralda Pampers Confort Sec G 28un', 'Pampers', 28, 'un', 'cat-higiene'),
    produto('biscoito-recheado', 'Biscoito Recheado Chocolate 130g', 'Marca', 130, 'g'),
    produto('mandioca-1kg', 'Mandioca Congelada 1kg', 'Marca', 1, 'kg', 'cat-congelados'),
    produto('ovos-12un', 'Ovos Brancos 12un', 'Marca', 12, 'un', 'cat-hortifruti'),
    produto('ovos-30un', 'Ovos Brancos Bandeja 30un', 'Marca', 30, 'un', 'cat-hortifruti'),
    produto('sem-estoque', 'Chocolate Especial 100g', 'Especial', 100, 'g'),
  ]
  const precos = [
    preco('arroz-camil-5kg', 'completo', 24, '2026-12-20T12:00:00.000Z'),
    preco('arroz-camil-5kg', 'barato', 22),
    preco('arroz-tio-joao-5kg', 'completo', 26),
    preco('arroz-tio-joao-5kg', 'barato', 25),
    preco('arroz-parboilizado-5kg', 'completo', 23),
    preco('feijao-carioca-1kg', 'completo', 8),
    preco('feijao-carioca-1kg', 'barato', 7.5),
    preco('cafe-pilao-500g', 'completo', 18, '2026-12-29T12:00:00.000Z', 'IN_STOCK', {
      price: 15,
      name: 'Clube Completo',
      condition: null,
      until: null,
    }),
    preco('cafe-pilao-500g', 'barato', 17),
    preco('cafe-soluvel-100g', 'completo', 12),
    preco('bebida-lactea-cafe', 'completo', 3),
    preco('leite-integral-1l', 'completo', 5),
    preco('leite-integral-1l', 'barato', 4.8),
    preco('leite-desnatado-1l', 'completo', 5.2),
    preco('leite-sem-lactose-1l', 'completo', 6),
    preco('detergente-ype-500ml', 'completo', 3),
    preco('detergente-ype-500ml', 'barato', 2.8),
    preco('fralda-m', 'completo', 40),
    preco('fralda-g', 'completo', 42),
    preco('biscoito-recheado', 'completo', 4),
    preco('mandioca-1kg', 'completo', 9),
    preco('ovos-12un', 'completo', 10),
    preco('ovos-30un', 'completo', 22),
    preco('sem-estoque', 'completo', 9, '2026-12-29T12:00:00.000Z', 'OUT_OF_STOCK'),
    // mercado parcial é barato, mas não tem café nem leite
    preco('arroz-camil-5kg', 'parcial', 20),
    preco('feijao-carioca-1kg', 'parcial', 7),
  ]

  return criarBaseMavi({
    produtos,
    precos,
    mercados,
    coletas: {
      completo: '2026-12-29T12:00:00.000Z',
      barato: '2026-12-29T12:00:00.000Z',
      parcial: '2026-12-29T12:00:00.000Z',
    },
    versao: 'fixture-v1',
    cortes: [
      {
        animal: 'Boi',
        corte: 'Picanha',
        ofertas: [
          { mercado: 'completo', nome: 'Picanha Bovina', precoKg: 80, link: 'https://example.com/picanha' },
          { mercado: 'barato', nome: 'Picanha Bovina', precoKg: 75 },
        ],
      },
    ],
    coletasCarnes: {
      completo: '2026-12-29T12:00:00.000Z',
      barato: '2026-12-29T12:00:00.000Z',
    },
    postos: [posto('POSTO UM LTDA', 6.19), posto('POSTO DOIS LTDA', 6.19), posto('POSTO TRES LTDA', 6.49)],
  })
}
