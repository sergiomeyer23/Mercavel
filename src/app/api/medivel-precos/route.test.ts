import { describe, expect, it } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from './route'

describe('GET /api/medivel-precos', () => {
  it('responde com Cache-Control público (a base só muda a cada deploy)', async () => {
    const resposta = await GET(new NextRequest('http://localhost/api/medivel-precos?q=dipirona'))
    expect(resposta.status).toBe(200)
    expect(resposta.headers.get('Cache-Control')).toMatch(/s-maxage=\d+/)
  }, 30_000) // a 1ª chamada carrega os 11,8 MB de JSON

  it('aceita termo gigante sem estourar e limita o tamanho por página', async () => {
    const resposta = await GET(new NextRequest(`http://localhost/api/medivel-precos?q=${'a'.repeat(4000)}&perPage=9999`))
    expect(resposta.status).toBe(200)
    const corpo = await resposta.json()
    expect(corpo.itens?.length ?? 0).toBeLessThanOrEqual(50)
  })
})
