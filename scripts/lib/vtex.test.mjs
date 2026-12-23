import { afterEach, expect, test, vi } from 'vitest'
import { criarClienteVtex } from './vtex.mjs'

afterEach(() => vi.unstubAllGlobals())

test('pagina incompleta no meio nao encerra a varredura', async () => {
  const produto = (i) => ({
    productName: `p${i}`,
    items: [{ ean: `789000000${String(i).padStart(4, '0')}`, sellers: [{ commertialOffer: { Price: 1, IsAvailable: true } }] }],
  })
  const paginas = [49, 50, 3].map((n, p) => Array.from({ length: n }, (_, i) => produto(p * 50 + i)))
  vi.stubGlobal('fetch', async (url) => {
    const de = Number(new URL(url).searchParams.get('_from'))
    return Response.json(paginas[de / 50] ?? [])
  })
  expect(await criarClienteVtex({ base: 'https://loja.test' }).varrerCategoria([1])).toHaveLength(102)
})
