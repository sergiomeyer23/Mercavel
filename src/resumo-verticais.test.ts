import { describe, expect, it } from 'vitest'
import { resumirFarmacias, resumirPostos } from './resumo-verticais'

const posto = (nome: string, combustivel: string, preco: number, dataColeta = '2026-12-01') => ({
  nome,
  bandeira: 'IPIRANGA',
  endereco: `RUA ${nome}, 1`,
  combustivel,
  preco,
  dataColeta,
})

describe('resumirPostos', () => {
  it('usa só a coleta mais recente de cada posto e combustível', () => {
    const r = resumirPostos([
      posto('A', 'Etanol', 4.5, '2026-11-20'),
      posto('A', 'Etanol', 4.0, '2026-12-01'),
      posto('B', 'Etanol', 5.0),
      posto('B', 'GLP', 110),
    ])
    expect(r.totalPostos).toBe(2)
    expect(r.precosVigentes).toBe(3)
    const etanol = r.combustiveis.find((c) => c.combustivel === 'Etanol')
    expect(etanol).toMatchObject({ menor: 4, maior: 5, media: 4.5, postos: 2, postoMenor: 'A', unidade: 'litro' })
    expect(r.combustiveis.find((c) => c.combustivel === 'GLP')?.unidade).toBe('botijão de 13 kg')
    expect(r.postos.find((p) => p.nome === 'B')?.combustiveis).toBe(2)
    expect(r.ultimaColeta).toBe('2026-12-01')
  })

  it('base vazia dá resumo vazio', () => {
    expect(resumirPostos([])).toMatchObject({ totalPostos: 0, precosVigentes: 0, ultimaColeta: null, combustiveis: [] })
  })
})

const farm = (farmacia: string, nome: string, preco: number, ean = '1', marca = 'Ems') => ({
  ean,
  nome,
  marca,
  farmacia,
  preco,
  dataColeta: '2026-12-07',
})

describe('resumirFarmacias', () => {
  it('conta produtos, compara o mesmo código entre farmácias e acha a maior diferença', () => {
    const r = resumirFarmacias([
      farm('Estrela', 'Dipirona', 10, '1'),
      farm('Estrela', 'Dipirona', 12, '1'),
      farm('Pague Menos', 'Dipirona', 15, '1'),
      farm('Estrela', 'Soro', 5, '2', 'Outras'),
    ])
    expect(r).toMatchObject({ precos: 4, produtos: 2, emMaisDeUma: 1, ultimaColeta: '2026-12-07' })
    expect(r.maiorDiferenca).toMatchObject({ nome: 'Dipirona', diferenca: 5 })
    expect(r.maiorDiferenca?.barata).toEqual({ farmacia: 'Estrela', preco: 10 })
    expect(r.maiorDiferenca?.cara).toEqual({ farmacia: 'Pague Menos', preco: 15 })
    expect(r.farmacias[0]).toMatchObject({ farmacia: 'Estrela', precos: 3, produtos: 2 })
    // "Outras" não entra como marca
    expect(r.marcas).toEqual([{ marca: 'Ems', produtos: 1 }])
  })

  it('base vazia não quebra', () => {
    expect(resumirFarmacias([])).toMatchObject({ precos: 0, produtos: 0, maiorDiferenca: null, farmacias: [] })
  })
})
