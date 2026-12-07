import { describe, expect, it } from 'vitest'
import { buscarPrecos, farmaciasComPrecos, lojaDaFarmacia, resumoPrecos, slugParaIdFarmacia, ultimaAtualizacao, validarPrecosFarmacia } from './farmacia'
import type { PrecoFarmacia } from './farmacia'
import { linkGoogleMaps, linkWaze } from './postos'

const linha = (parcial: Partial<PrecoFarmacia>): PrecoFarmacia => ({
  ean: '7891234567890',
  nome: 'Dipirona 500mg 20 comprimidos',
  marca: 'Genérico',
  farmacia: 'Estrela',
  preco: 12.9,
  dataColeta: '2026-12-07',
  ...parcial,
})

describe('validarPrecosFarmacia', () => {
  it('descarta o que não tem forma de preço e aceita o resto', () => {
    expect(validarPrecosFarmacia('nada')).toEqual([])
    expect(validarPrecosFarmacia([linha({ preco: 0 })])).toEqual([])
    expect(validarPrecosFarmacia([linha({ dataColeta: 'data-ruim' })])).toEqual([])
    expect(validarPrecosFarmacia([linha({})])).toHaveLength(1)
  })

  it('com array vazio não inventa nada', () => {
    expect(validarPrecosFarmacia([])).toEqual([])
    expect(farmaciasComPrecos([])).toEqual([])
    expect(ultimaAtualizacao([])).toBeNull()
  })
})

describe('farmaciasComPrecos', () => {
  it('só lista as farmácias que têm preço no JSON', () => {
    expect(farmaciasComPrecos([linha({}), linha({ farmacia: 'Nissei' }), linha({ farmacia: 'Estrela' })])).toEqual([
      'Estrela',
      'Nissei',
    ])
  })
})

describe('slugParaIdFarmacia', () => {
  it('vira id que o trigger do banco aceita, com prefixo farma-', () => {
    expect(slugParaIdFarmacia('Dipirona 500mg 20cp')).toBe('farma-dipirona-500mg-20cp')
    expect(slugParaIdFarmacia('São João')).toBe('farma-sao-joao')
    expect(slugParaIdFarmacia('  ')).toBe('farma-sem-nome')
    for (const id of [slugParaIdFarmacia('Dipirona 500mg'), slugParaIdFarmacia('São João')]) {
      expect(id).toMatch(/^[a-z0-9][a-z0-9-]{0,99}$/)
    }
  })
})

describe('buscarPrecos', () => {
  const base = [
    linha({ nome: 'Dipirona 500mg', farmacia: 'Estrela', preco: 12.9 }),
    linha({ nome: 'Dipirona 1g', farmacia: 'São João', preco: 6.99 }),
    linha({ nome: 'Paracetamol 750mg', farmacia: 'Estrela', preco: 8.5 }),
  ]

  it('filtra por termo (sem acento) e por farmácia', () => {
    expect(buscarPrecos(base, { termo: 'dipirona' }).total).toBe(2)
    expect(buscarPrecos(base, { termo: 'dipirona', farmacia: 'Estrela' }).total).toBe(1)
    expect(buscarPrecos(base, { termo: 'sao joao' }).total).toBe(1)
    expect(buscarPrecos(base, { termo: 'nada aqui' }).total).toBe(0)
  })

  it('pagina sem repetir nem embaralhar: a ordem é fixa', () => {
    const p1 = buscarPrecos(base, { porPagina: 2, pagina: 1 })
    const p2 = buscarPrecos(base, { porPagina: 2, pagina: 2 })
    expect(p1.itens.map((p) => p.nome)).toEqual(['Dipirona 1g', 'Dipirona 500mg'])
    expect(p2.itens.map((p) => p.nome)).toEqual(['Paracetamol 750mg'])
    expect(p1.totalPaginas).toBe(2)
  })

  it('limita a página a no máximo 50 itens e no mínimo 1', () => {
    expect(buscarPrecos(base, { porPagina: 500 }).porPagina).toBe(50)
    expect(buscarPrecos(base, { porPagina: 0 }).porPagina).toBe(20)
    expect(buscarPrecos(base, { pagina: 99 }).pagina).toBe(1)
  })
})

describe('resumoPrecos', () => {
  it('total, quantos preços por farmácia e última coleta', () => {
    const resumo = resumoPrecos([
      linha({}),
      linha({ farmacia: 'Nissei' }),
      linha({ farmacia: 'Estrela', dataColeta: '2026-12-01' }),
    ])
    expect(resumo.total).toBe(3)
    expect(resumo.porFarmacia).toEqual([
      { farmacia: 'Estrela', total: 2 },
      { farmacia: 'Nissei', total: 1 },
    ])
    expect(resumo.ultimaAtualizacao).toBe('2026-12-07')
  })
})

import estrelaJson from './data/farmacia-precos-estrela.json'
import saoJoaoJson from './data/farmacia-precos-sao-joao.json'
import precoPopularJson from './data/farmacia-precos-preco-popular.json'
import pagueMenosJson from './data/farmacia-precos-pague-menos.json'

describe('base dividida por farmácia (4 arquivos, não um único)', () => {
  // A base é dividida porque o arquivo único de 15,5 MB não sobe pela API
  // do GitHub (HTTP 413). Se a divisão perder ou duplicar item, a busca
  // muda — por isso os totais exatos ficam travados aqui.
  const base = validarPrecosFarmacia([...estrelaJson, ...saoJoaoJson, ...precoPopularJson, ...pagueMenosJson])

  it('totaliza 74.070 preços, com as contagens por farmácia', () => {
    expect(base).toHaveLength(74070)
    expect(resumoPrecos(base).porFarmacia).toEqual([
      { farmacia: 'Pague Menos', total: 26649 },
      { farmacia: 'São João', total: 21730 },
      { farmacia: 'Preço Popular', total: 16196 },
      { farmacia: 'Estrela', total: 9495 },
    ])
  })

  it('cada item está no arquivo da sua farmácia', () => {
    expect(estrelaJson.every((p) => p.farmacia === 'Estrela')).toBe(true)
    expect(saoJoaoJson.every((p) => p.farmacia === 'São João')).toBe(true)
    expect(precoPopularJson.every((p) => p.farmacia === 'Preço Popular')).toBe(true)
    expect(pagueMenosJson.every((p) => p.farmacia === 'Pague Menos')).toBe(true)
  })

  it('a busca sobre a base junta dá os mesmos totais de antes da divisão', () => {
    expect(buscarPrecos(base, { termo: 'dipirona' }).total).toBe(158)
    expect(buscarPrecos(base, { farmacia: 'Estrela' }).total).toBe(9495)
  })
})

describe('ultimaAtualizacao', () => {
  it('é a data da coleta mais recente', () => {
    expect(ultimaAtualizacao([linha({ dataColeta: '2026-12-01' }), linha({ dataColeta: '2026-12-07' })])).toBe('2026-12-07')
  })
})

describe('lojaDaFarmacia', () => {
  it('procura a rede em Cascavel, sem endereço inventado', () => {
    expect(lojaDaFarmacia('São João')).toEqual({ nome: 'Farmácia São João', endereco: '' })
    expect(lojaDaFarmacia(' Pague Menos ')).toEqual({ nome: 'Farmácia Pague Menos', endereco: '' })
  })

  it('não repete "Farmácia" quando o nome já diz', () => {
    expect(lojaDaFarmacia('Farmácia Estrela').nome).toBe('Farmácia Estrela')
    expect(lojaDaFarmacia('Drogaria Catarinense').nome).toBe('Drogaria Catarinense')
  })

  it('gera os links do Google Maps e do Waze só com a rede e a cidade', () => {
    const q = encodeURIComponent('Farmácia São João, Cascavel - PR')
    expect(linkGoogleMaps(lojaDaFarmacia('São João'))).toBe(`https://www.google.com/maps/search/?api=1&query=${q}`)
    expect(linkWaze(lojaDaFarmacia('São João'))).toBe(`https://waze.com/ul?q=${q}&navigate=yes`)
  })

  it('toda farmácia da base tem uma busca válida', () => {
    for (const nome of ['Estrela', 'São João', 'Preço Popular', 'Pague Menos']) {
      expect(lojaDaFarmacia(nome).nome.length).toBeGreaterThan(8)
    }
  })
})

describe('buscarPrecos por categoria', () => {
  const base = [
    { ean: '1', nome: 'Dipirona 500mg 20 Comprimidos', marca: 'EMS', farmacia: 'Estrela', preco: 10, dataColeta: '2026-12-07' },
    { ean: '2', nome: 'Protetor Solar Facial FPS 50', marca: 'Isdin', farmacia: 'Estrela', preco: 80, dataColeta: '2026-12-07' },
  ]
  it('filtra pela categoria do produto', () => {
    expect(buscarPrecos(base, { categoria: 'pele' }).itens.map((i) => i.ean)).toEqual(['2'])
    expect(buscarPrecos(base, { categoria: 'medicamentos' }).itens.map((i) => i.ean)).toEqual(['1'])
    expect(buscarPrecos(base, { categoria: '' }).total).toBe(2)
  })
})
