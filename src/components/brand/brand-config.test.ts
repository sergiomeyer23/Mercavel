import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BRANDS } from './brand-config'

// os SVGs avulsos e os componentes desenham a mesma marca: se um mudar sem o outro, falha aqui
describe.each(Object.entries(BRANDS))('marca %s', (id, marca) => {
  it.each(['symbol', 'logo', 'logo-dark'])('%s.svg usa os caminhos do brand-config, sem imagem embutida', (arquivo) => {
    const svg = readFileSync(`public/brands/${id}/${arquivo}.svg`, 'utf8')
    expect(svg).toContain(marca.simbolo.d)
    expect(svg).toContain(marca.cor)
    if (arquivo !== 'symbol') expect(svg).toContain(marca.palavra.d)
    expect(svg).not.toMatch(/<image|data:|Gradient/)
  })
})
