import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import postosJson from './data/postos.json'
import estrela from './data/farmacia-precos-estrela.json'
import saoJoao from './data/farmacia-precos-sao-joao.json'
import precoPopular from './data/farmacia-precos-preco-popular.json'
import pagueMenos from './data/farmacia-precos-pague-menos.json'
import { marcaDaFarmacia, marcaDoPosto, TODAS_AS_MARCAS } from './marcas'

// bandeiras que ficam sem logo de propósito: "branca" é posto sem bandeira; as outras não têm site com logo
// que eu tenha conseguido baixar com segurança (ver docs/verticais.md). Bandeira nova na ANP cai neste teste.
const SEM_LOGO = ['BRANCA', 'ESTRADA', 'NEXTA', 'NACIONAL GÁS BUTANO']

describe('marcas', () => {
  it('todo arquivo de logo cadastrado existe em public/', () => {
    for (const m of TODAS_AS_MARCAS) expect(existsSync(new URL(`../public${m.logo}`, import.meta.url)), m.logo).toBe(true)
  })

  it('reconhece a bandeira sem depender de acento ou caixa', () => {
    expect(marcaDoPosto('LIQUIGÁS')?.nome).toBe('Liquigás')
    expect(marcaDoPosto(' ipiranga ')?.nome).toBe('Ipiranga')
    expect(marcaDoPosto('BRANCA')).toBeNull()
    expect(marcaDoPosto('')).toBeNull()
  })

  it('reconhece a rede de farmácia', () => {
    expect(marcaDaFarmacia('São João')?.logo).toBe('/logos/farmacias/sao-joao.png')
    expect(marcaDaFarmacia('Preço Popular')?.nome).toBe('Farmácia Preço Popular')
    expect(marcaDaFarmacia('Rede Que Nao Existe')).toBeNull()
  })

  it('toda bandeira de posto da base tem logo ou está na lista de exceções', () => {
    const bandeiras = new Set((postosJson as { bandeira: string }[]).map((p) => p.bandeira).filter(Boolean))
    for (const b of bandeiras) expect(marcaDoPosto(b) !== null || SEM_LOGO.includes(b), `bandeira sem logo: ${b}`).toBe(true)
  })

  it('toda rede de farmácia da base tem logo', () => {
    const redes = new Set([...estrela, ...saoJoao, ...precoPopular, ...pagueMenos].map((p) => p.farmacia))
    for (const r of redes) expect(marcaDaFarmacia(r), `farmácia sem logo: ${r}`).not.toBeNull()
  })
})
