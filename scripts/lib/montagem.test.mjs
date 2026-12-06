import { describe, expect, it } from 'vitest'
import { categoriaDe, subcategoriaDe } from './categorias.mjs'
import { tamanhoDoNome } from './tamanho.mjs'
import { limparNome, slug } from './texto.mjs'
import { normalizarEan } from './vtex.mjs'

describe('tamanhoDoNome', () => {
  it('le o tamanho do nome', () => {
    expect(tamanhoDoNome('Arroz Tipo 1 5kg')).toEqual({ quantidade: 5, unidade: 'KG', texto: '5 kg' })
    expect(tamanhoDoNome('Leite 1,5 L')).toMatchObject({ quantidade: 1.5, unidade: 'L' })
    expect(tamanhoDoNome('Tempero 500mg')).toMatchObject({ quantidade: 0.5, unidade: 'G' })
  })
  it('usa o último tamanho quando há mais de um', () => {
    expect(tamanhoDoNome('Biscoito 3 un 130g')).toMatchObject({ quantidade: 130, unidade: 'G' })
  })
  it('entende unidades por extenso', () => {
    expect(tamanhoDoNome('Pano Umedecido Pote 35 Unidades')).toMatchObject({ quantidade: 35, unidade: 'UN', texto: '35 un' })
    expect(tamanhoDoNome('Saco para Lixo 50l Dover Roll 20 Unidades')).toMatchObject({ quantidade: 20, unidade: 'UN' })
    expect(tamanhoDoNome('Limpador Veja com 3 unidades de 500ml')).toMatchObject({ quantidade: 500, unidade: 'ML' })
  })
  it('sem tamanho no nome, cai em por kg ou 1 un', () => {
    expect(tamanhoDoNome('Banana prata', 'kg').texto).toBe('por kg')
    expect(tamanhoDoNome('Alface crespa', 'un').texto).toBe('1 un')
  })
})

describe('categoriaDe', () => {
  it('mapeia o primeiro nível do mercado', () => {
    expect(categoriaDe('/Mercearia e Alimentos/Arroz/')).toBe('cat-mercearia')
    expect(categoriaDe('/Frios e Laticínios/Queijos/')).toBe('cat-laticinios')
    expect(categoriaDe('/Higiene e Beleza/Cabelos/')).toBe('cat-higiene')
    expect(categoriaDe('/Pet Shop/Rações/')).toBe('cat-pet')
  })
  it('cai em outros quando não reconhece', () => {
    expect(categoriaDe('/Automotivo/')).toBe('cat-outros')
    expect(categoriaDe(null)).toBe('cat-outros')
  })
  it('devolve o segundo nível como subcategoria', () => {
    expect(subcategoriaDe('/Padaria/Pães/')).toBe('Pães')
    expect(subcategoriaDe('/Padaria/')).toBeNull()
  })
})

describe('texto', () => {
  it('limpa aspas duplicadas e espaços', () => {
    expect(limparNome("''Capsula''  Nescafé   Farmers ")).toBe('Capsula Nescafé Farmers')
  })
  it('gera slug sem acento nem símbolo', () => {
    expect(slug('Açúcar Refinado União 1kg!')).toBe('acucar-refinado-uniao-1kg')
  })
})

describe('normalizarEan', () => {
  it('tira zeros à esquerda e rejeita código inválido', () => {
    expect(normalizarEan('0789100045746')).toBe('789100045746')
    expect(normalizarEan('abc')).toBeNull()
    expect(normalizarEan('123')).toBeNull()
  })
  it('descarta código interno de balança (13 dígitos começando com 2)', () => {
    expect(normalizarEan('2012345678905')).toBeNull()
  })
})

import { itemValido, lerArquivoDoCatalogo } from './leitura.mjs'
import { criarClienteVtex } from './vtex.mjs'

describe('lerProduto', () => {
  const { lerProduto } = criarClienteVtex({})
  const itemBase = (extra = {}) => ({
    ean: '7891962027388',
    itemId: '1',
    sellers: [{ commertialOffer: { Price: 20.5, ListPrice: 22, IsAvailable: true } }],
    measurementUnit: 'un',
    unitMultiplier: 1,
    ...extra,
  })
  const produtoBase = (itens) => ({
    productName: 'Panettone Bauducco 400g',
    brand: 'Bauducco',
    categories: ['/Padaria/'],
    link: 'https://www.supermuffato.com.br/panettone',
    items: itens,
  })

  it('guarda a primeira imagem do item', () => {
    const [item] = lerProduto(
      produtoBase([
        itemBase({
          images: [
            { imageUrl: 'https://muffatosupermercados.vteximg.com.br/arquivos/ids/412950/7891962027388.png' },
            { imageUrl: 'https://muffatosupermercados.vteximg.com.br/arquivos/ids/412951/7891962027388_1.png' },
          ],
        }),
      ]),
    )
    expect(item.imagem).toBe('https://muffatosupermercados.vteximg.com.br/arquivos/ids/412950/7891962027388.png')
  })
  it('sem imagem, guarda null', () => {
    const [item] = lerProduto(produtoBase([itemBase()]))
    expect(item.imagem).toBeNull()
  })
  it('guarda a descrição do catálogo, sem HTML', () => {
    const [item] = lerProduto({ ...produtoBase([itemBase()]), description: '<p>Pó <b>ultrafino</b> que remove manchas.</p>' })
    expect(item.descricao).toBe('Pó ultrafino que remove manchas.')
  })
  it('sem descrição, guarda null', () => {
    const [item] = lerProduto(produtoBase([itemBase()]))
    expect(item.descricao).toBeNull()
    const [semTexto] = lerProduto({ ...produtoBase([itemBase()]), description: '   ' })
    expect(semTexto.descricao).toBeNull()
  })
})

describe('lerArquivoDoCatalogo', () => {
  const item = { ean: '7891000100103', nome: 'Leite 1L', preco: 5.5 }
  it('le um arquivo bom e descarta item invalido', () => {
    const lido = lerArquivoDoCatalogo(
      JSON.stringify({ coletadoEm: '2026-11-17T09:00:00Z', itens: [item, { ean: 1, nome: 'x', preco: 2 }, null, { ...item, preco: 'a' }] }),
    )
    expect(lido.itens).toEqual([item])
    expect(lido.descartados).toBe(3)
    expect(lido.coletadoEm).toBe('2026-11-17T09:00:00Z')
  })
  it('recusa JSON truncado e formato sem itens, com motivo', () => {
    expect(() => lerArquivoDoCatalogo('{"itens": [')).toThrow(/JSON invalido/)
    expect(() => lerArquivoDoCatalogo('{}')).toThrow(/itens/)
    expect(() => lerArquivoDoCatalogo('null')).toThrow(/itens/)
  })
  it('ignora data de coleta invalida', () => {
    expect(lerArquivoDoCatalogo(JSON.stringify({ coletadoEm: 'ontem', itens: [] })).coletadoEm).toBeNull()
  })
  it('itemValido exige ean, nome e preco finito', () => {
    expect(itemValido(item)).toBe(true)
    expect(itemValido({ ...item, preco: Infinity })).toBe(false)
    expect(itemValido({ ...item, nome: '' })).toBe(false)
  })
})
