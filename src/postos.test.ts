import { describe, expect, it } from 'vitest'
import {
  buscaDoPosto,
  linkGoogleMaps,
  linkWaze,
  menorPrecoPorCombustivel,
  precosAtuais,
  ultimaAtualizacao,
  unidadeDoCombustivel,
  validarPostos,
} from './postos'
import type { Posto } from './postos'

const linha = (parcial: Partial<Posto>): Posto => ({
  nome: 'Posto Exemplo',
  bandeira: 'Petrobras',
  endereco: 'Av. Brasil, 1000',
  combustivel: 'GASOLINA COMUM',
  preco: 6.29,
  dataColeta: '2026-12-07',
  ...parcial,
})

describe('validarPostos', () => {
  it('descarta o que não tem forma de preço e aceita o resto', () => {
    expect(validarPostos('nada')).toEqual([])
    expect(validarPostos([{ nome: 'P', combustivel: 'ETANOL', preco: -1, dataColeta: '2026-12-07' }])).toEqual([])
    expect(validarPostos([{ nome: 'P', combustivel: 'ETANOL', preco: 4.5, dataColeta: 'data-ruim' }])).toEqual([])
    expect(validarPostos([linha({})])).toHaveLength(1)
  })

  it('normaliza o combustível pra maiúsculo', () => {
    expect(validarPostos([linha({ combustivel: 'gasolina comum' })])[0].combustivel).toBe('GASOLINA COMUM')
  })
})

describe('precosAtuais', () => {
  it('pega a coleta mais recente por posto+combustível, mesmo que o preço antigo seja menor', () => {
    const base = [
      linha({ preco: 5.99, dataColeta: '2026-12-01' }),
      linha({ preco: 6.29, dataColeta: '2026-12-07' }),
      linha({ combustivel: 'ETANOL', preco: 4.1, dataColeta: '2026-12-07' }),
      linha({ nome: 'Outro Posto', preco: 6.19, dataColeta: '2026-12-06' }),
    ]
    const atuais = precosAtuais(base)
    expect(atuais).toHaveLength(3)
    expect(atuais.find((p) => p.combustivel === 'GASOLINA COMUM' && p.nome === 'Posto Exemplo')?.preco).toBe(6.29)
  })

  it('com array vazio não inventa nada', () => {
    expect(precosAtuais([])).toEqual([])
    expect(menorPrecoPorCombustivel([])).toEqual([])
    expect(ultimaAtualizacao([])).toBeNull()
  })
})

describe('menorPrecoPorCombustivel', () => {
  it('tira o menor só entre os preços vigentes', () => {
    const base = [
      linha({ preco: 5.99, dataColeta: '2026-12-01' }),
      linha({ preco: 6.29, dataColeta: '2026-12-07' }),
      linha({ nome: 'Outro Posto', preco: 6.19, dataColeta: '2026-12-06' }),
    ]
    const menores = menorPrecoPorCombustivel(base)
    expect(menores).toHaveLength(1)
    expect(menores[0].preco).toBe(6.19)
    expect(menores[0].posto).toBe('Outro Posto')
  })
})

describe('unidadeDoCombustivel', () => {
  it('GLP é por botijão de 13 kg, GNV por m³, o resto por litro', () => {
    expect(unidadeDoCombustivel('GLP')).toBe('botijão de 13 kg')
    expect(unidadeDoCombustivel('GNV')).toBe('m³')
    expect(unidadeDoCombustivel('GASOLINA COMUM')).toBe('litro')
    expect(unidadeDoCombustivel('ETANOL')).toBe('litro')
    expect(unidadeDoCombustivel('DIESEL S10')).toBe('litro')
  })
})

describe('ultimaAtualizacao', () => {
  it('é a data da coleta mais recente', () => {
    expect(ultimaAtualizacao([linha({ dataColeta: '2026-12-01' }), linha({ dataColeta: '2026-12-07' })])).toBe('2026-12-07')
  })
})

describe('média e comparação do menor preço', () => {
  const base = [
    linha({ nome: 'Barato', preco: 6.0, endereco: 'Rua A, 1', bairro: 'CENTRO' }),
    linha({ nome: 'Médio', preco: 6.5 }),
    linha({ nome: 'Caro', preco: 7.0 }),
    linha({ nome: 'Barato', combustivel: 'ETANOL', preco: 4.0 }),
  ]

  it('compara o menor preço com a média dos postos vigentes', () => {
    const gasolina = menorPrecoPorCombustivel(base).find((m) => m.combustivel === 'GASOLINA COMUM')!
    expect(gasolina.media).toBe(6.5)
    expect(gasolina.postosNaMedia).toBe(3)
    expect(gasolina.abaixoDaMedia).toBe(0.5)
    expect(gasolina.percentualAbaixo).toBe(7.7)
    expect(gasolina.endereco).toBe('Rua A, 1')
    expect(gasolina.bairro).toBe('CENTRO')
  })

  it('usa só o preço vigente de cada posto na média, não o histórico', () => {
    const comHistorico = [...base, linha({ nome: 'Caro', preco: 9.9, dataColeta: '2026-11-01' })]
    expect(menorPrecoPorCombustivel(comHistorico).find((m) => m.combustivel === 'GASOLINA COMUM')!.media).toBe(6.5)
  })

  it('com um posto só, ou todos iguais, não inventa desconto', () => {
    const sozinho = menorPrecoPorCombustivel(base).find((m) => m.combustivel === 'ETANOL')!
    expect(sozinho.postosNaMedia).toBe(1)
    expect(sozinho.abaixoDaMedia).toBe(0)
    expect(sozinho.percentualAbaixo).toBe(0)
    const iguais = menorPrecoPorCombustivel([linha({ nome: 'A' }), linha({ nome: 'B' })])[0]
    expect(iguais.abaixoDaMedia).toBe(0)
    expect(iguais.percentualAbaixo).toBe(0)
  })
})

describe('links do posto no mapa', () => {
  const posto = { nome: 'AUTO POSTO MUFFATO LTDA', endereco: 'AVENIDA BRASIL, 5101', bairro: 'CENTRO' }

  it('monta a busca com nome sem LTDA, endereço, bairro e cidade', () => {
    expect(buscaDoPosto(posto)).toBe('AUTO POSTO MUFFATO, AVENIDA BRASIL, 5101, CENTRO, Cascavel - PR')
  })

  it('sem endereço nem bairro, ainda busca pelo nome na cidade', () => {
    expect(buscaDoPosto({ nome: 'POSTO X', endereco: '' })).toBe('POSTO X, Cascavel - PR')
  })

  it('gera links do Google Maps e do Waze com o texto codificado', () => {
    const q = encodeURIComponent('AUTO POSTO MUFFATO, AVENIDA BRASIL, 5101, CENTRO, Cascavel - PR')
    expect(linkGoogleMaps(posto)).toBe(`https://www.google.com/maps/search/?api=1&query=${q}`)
    expect(linkWaze(posto)).toBe(`https://waze.com/ul?q=${q}&navigate=yes`)
  })

  it('o bairro do CSV sobrevive à validação', () => {
    const v = validarPostos([{ nome: 'P', combustivel: 'ETANOL', preco: 4.5, dataColeta: '2026-12-07', bairro: ' CENTRO ' }])
    expect(v[0].bairro).toBe('CENTRO')
  })
})
