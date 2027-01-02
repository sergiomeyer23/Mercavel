import { describe, expect, it } from 'vitest'
import { subtotalGondolaItem } from './calculos'
import type { Estimativa } from './estimativa'
import {
  adicionarOuSomar,
  alternarModoPreco,
  lerPrecoDigitado,
  lerQuantidade,
  precoDaLinha,
  precoNoModo,
  proximaQuantidade,
  reporItem,
  resumirLista,
  separarEspecificacao,
  textoSemPreco,
} from './lista-mobile-regras'
import type { ItemListaGenerica } from './tipos'

function item(id: string, extra: Partial<ItemListaGenerica> = {}): ItemListaGenerica {
  return {
    id,
    nome: id,
    quantidade: 1,
    unidade: 'un',
    pego: false,
    precoGondola: null,
    modoPreco: 'unitario',
    ...extra,
  }
}

const estimativa = (subtotal: number): Estimativa => ({
  subtotal,
  unitario: subtotal,
  produtoId: 'p',
  produtoNome: 'P',
  mercadoNome: 'Mercado',
  fonte: 'site',
  coletadoEm: '2027-01-01',
})

describe('quantidade', () => {
  it('nunca passa do mínimo nem remove o item', () => {
    expect(proximaQuantidade(1, -1)).toBe(1)
    expect(proximaQuantidade(2, -1)).toBe(1)
    expect(proximaQuantidade(0.5, -1)).toBe(0.5)
    expect(proximaQuantidade(1.5, 1)).toBe(2)
  })

  it('decimal só nas unidades fracionáveis; inválido devolve null', () => {
    expect(lerQuantidade('1,5', 'kg')).toBe(1.5)
    expect(lerQuantidade('1,5', 'un')).toBeNull()
    expect(lerQuantidade('3', 'un')).toBe(3)
    for (const texto of ['', '0', 'abc', '-2', '1000', '0,001']) expect(lerQuantidade(texto, 'kg')).toBeNull()
  })
})

describe('preço da gôndola', () => {
  it('separa vazio, inválido e válido', () => {
    expect(lerPrecoDigitado('R$ ')).toEqual({ tipo: 'vazio' })
    expect(lerPrecoDigitado('R$ abc')).toEqual({ tipo: 'invalido' })
    expect(lerPrecoDigitado('R$ 17,90')).toEqual({ tipo: 'valido', valor: 17.9 })
  })

  it('alternar por un e total recalcula o campo e mantém o subtotal', () => {
    const cafe = item('cafe', { quantidade: 2, precoGondola: 17.9 })
    const total = alternarModoPreco(cafe, 'total')
    expect(total).toMatchObject({ modoPreco: 'total', precoGondola: 35.8 })
    expect(alternarModoPreco(total, 'unitario')).toMatchObject({ modoPreco: 'unitario', precoGondola: 17.9 })
  })

  it('divisão que não fecha muda só a exibição, nunca o subtotal', () => {
    const tres = item('tres', { quantidade: 3, precoGondola: 10, modoPreco: 'total' })
    expect(precoNoModo(tres, 'unitario')).toBe(3.33)
    expect(subtotalGondolaItem(alternarModoPreco(tres, 'unitario'))).toBe(10)
  })
})

describe('resumo do rodapé', () => {
  const precos: Record<string, Estimativa | null> = { leite: estimativa(27.95), sal: null }
  const precoDe = (i: ItemListaGenerica) => precoDaLinha(i, precos[i.id] ?? null)

  it('informado prevalece, estimado entra, sem preço fica fora e é contado', () => {
    precos.cafe = estimativa(99)
    const lista = [
      item('cafe', { quantidade: 2, precoGondola: 17.9 }),
      item('leite', { pego: true }),
      item('sal'),
    ]
    expect(resumirLista(lista, precoDe)).toEqual({
      totalItens: 3,
      pegos: 1,
      total: 63.75,
      totalPegos: 27.95,
      semPreco: 1,
      rotuloTotal: 'Total estimado',
    })
    expect(textoSemPreco(2)).toBe('Total estimado sem 2 itens sem preço')
    expect(textoSemPreco(1)).toBe('Total estimado sem 1 item sem preço')
    expect(textoSemPreco(0)).toBeNull()
  })

  it('tudo informado vira "Total da lista"', () => {
    expect(resumirLista([item('a', { precoGondola: 5 })], precoDe).rotuloTotal).toBe('Total da lista')
  })
})

describe('adicionar e desfazer', () => {
  it('repetido soma na mesma linha, mesmo com outra escrita', () => {
    const lista = [item('a', { nome: 'Café em pó 500 g', quantidade: 2, pego: true })]
    const resultado = adicionarOuSomar(lista, item('b', { nome: 'cafe em po 500g' }))
    expect(resultado).toMatchObject({ jaEstava: true, itemId: 'a' })
    expect(resultado.itens).toHaveLength(1)
    expect(resultado.itens[0]).toMatchObject({ quantidade: 3, pego: false })
  })

  it('outra unidade é outra linha', () => {
    const lista = [item('a', { nome: 'Leite' })]
    expect(adicionarOuSomar(lista, item('b', { nome: 'Leite', unidade: 'cx' })).itens).toHaveLength(2)
  })

  it('desfazer devolve na mesma posição e não duplica', () => {
    const b = item('b', { quantidade: 4, precoGondola: 3 })
    const reposta = reporItem([item('a'), item('c')], b, 1)
    expect(reposta.map((i) => i.id)).toEqual(['a', 'b', 'c'])
    expect(reposta[1]).toEqual(b)
    expect(reporItem(reposta, b, 1)).toHaveLength(3)
  })
})

it('separa a especificação sem mudar o texto', () => {
  expect(separarEspecificacao('Papel higiênico 12 rolos')).toEqual({
    principal: 'Papel higiênico',
    especificacao: '12 rolos',
  })
  expect(separarEspecificacao('Pão francês')).toEqual({ principal: 'Pão francês', especificacao: null })
})
