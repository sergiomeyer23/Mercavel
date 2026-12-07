import { describe, expect, it } from 'vitest'
import { idDoProdutoPorEan, idPorEan, normalizarEan } from './ean'

// mapas sintéticos no formato real (id do produto -> EAN; EAN antigo -> id do sobrevivente)
const eanPorProduto: Record<string, string> = {
  'arroz-prato-fino-5kg-abc123': '7891234567890',
  'cafe-torrado-500g-def456': '7891234567891',
  'leite-integral-1l-ghi789': '12345678',
}
const porEan: Record<string, string> = {
  '7890000000001': 'arroz-prato-fino-5kg-abc123',
}

describe('normalizarEan', () => {
  it('tira tudo que não é dígito e os zeros à esquerda', () => {
    expect(normalizarEan('7891234567890')).toBe('7891234567890')
    expect(normalizarEan('07891234567890')).toBe('7891234567890')
    expect(normalizarEan('7891 2345 6789-0')).toBe('7891234567890')
    expect(normalizarEan('')).toBe('')
  })
})

describe('idPorEan', () => {
  it('acha o produto pelo EAN direto', () => {
    expect(idPorEan('7891234567890', eanPorProduto, porEan)).toBe('arroz-prato-fino-5kg-abc123')
    expect(idPorEan('12345678', eanPorProduto, porEan)).toBe('leite-integral-1l-ghi789')
  })

  it('resolve o EAN antigo de um produto fundido pelo apelido', () => {
    expect(idPorEan('7890000000001', eanPorProduto, porEan)).toBe('arroz-prato-fino-5kg-abc123')
  })

  it('EAN que não está na base não retorna nada', () => {
    expect(idPorEan('7899999999999', eanPorProduto, porEan)).toBeUndefined()
  })

  it('o EAN direto ganha do apelido quando os dois existem', () => {
    expect(idPorEan('7891234567890', eanPorProduto, { '7891234567890': 'cafe-torrado-500g-def456' })).toBe(
      'arroz-prato-fino-5kg-abc123',
    )
  })
})

describe('idDoProdutoPorEan', () => {
  it('código vazio não procura nada', async () => {
    await expect(idDoProdutoPorEan('')).resolves.toBeUndefined()
    await expect(idDoProdutoPorEan('abc')).resolves.toBeUndefined()
  })
})
