import { describe, expect, it } from 'vitest'
import { baseMaviNoServidor } from './base-servidor'
import { estadoVazio, type EstadoMavi, type ItemParser } from './contratos'
import { buscarProdutos, listarCategorias, listarMercados } from './ferramentas-busca'
import { criarBaseFixture } from './fixtures'
import { lerItensDaLista } from './item-parser'
import { sugerirParaOcasiao } from './ocasioes'
import { montarComOrcamento } from './orcamento'
import { ESTILOS_OCASIAO, OCASIOES } from './plano-acoes'
import { adicionarItens } from './portao-existencia'

const base = criarBaseFixture()
const agora = new Date('2026-12-30T12:00:00.000Z')
const itens = (texto: string): ItemParser[] => lerItensDaLista(texto).itens
const vazio = (): EstadoMavi => estadoVazio(agora)

describe('buscarProdutos', () => {
  it('produto da base volta com o menor preço, mercado, fonte e data', () => {
    expect(buscarProdutos(base, 'feijão carioca', agora)).toMatchObject({
      encontrou: true,
      menorOferta: { precoCentavos: 700, mercadoNome: 'Parcial', fonte: 'site do parcial' },
    })
  })

  it('o que não existe volta sem oferta', () => {
    expect(buscarProdutos(base, 'pia', agora)).toMatchObject({ encontrou: false, menorOferta: null })
  })

  it('produto real sem coleta não é dado como encontrado', () => {
    expect(buscarProdutos(base, 'banana', agora)).toMatchObject({
      encontrou: false,
      semPreco: true,
      menorOferta: null,
    })
  })

  it('corte volta com preço por quilo', () => {
    expect(buscarProdutos(base, 'picanha', agora)).toMatchObject({
      encontrou: true,
      ofertaPorKg: { precoKgCentavos: 7500, mercadoNome: 'Barato' },
    })
  })
})

describe('categorias e mercados', () => {
  it('conta os produtos por categoria com nome legível', () => {
    const categorias = listarCategorias(base)
    expect(categorias.find((c) => c.nome === 'Hortifruti')?.produtos).toBe(2)
    expect(categorias.find((c) => c.nome === 'Frios')?.produtos).toBe(4)
    expect(categorias.map((c) => c.nome)).toContain('Açougue')
  })

  it('mercados trazem a data da última coleta', () => {
    expect(listarMercados(base)).toContainEqual({ nome: 'Barato', ultimaColeta: '2026-12-29T12:00:00.000Z' })
  })
})

describe('sugerirParaOcasiao', () => {
  it('escala pelas pessoas e separa o que não tem preço', () => {
    const para = (pessoas: number) => sugerirParaOcasiao(base, 'cafe_da_manha', pessoas, 'economica', agora)
    const quatro = para(4)
    expect(quatro?.itens.map((item) => item.termo)).toEqual(expect.arrayContaining(['leite', 'cafe']))
    expect(quatro?.semPreco.length).toBeGreaterThan(0)
    expect(quatro?.resumo.totalCentavos).toBeGreaterThan(0)
    const leites = (pessoas: number) => para(pessoas)?.itens.find((i) => i.termo === 'leite')?.quantidadeCompra
    expect(leites(20)).toBeGreaterThan(leites(4) ?? 0)
  })

  it('ocasião que não tem modelo volta null', () => {
    expect(sugerirParaOcasiao(base, 'casamento', 10, 'economica', agora)).toBeNull()
  })

  it('no catálogo real, todo item dos modelos existe', () => {
    const real = baseMaviNoServidor()
    for (const ocasiao of OCASIOES) {
      for (const estilo of ESTILOS_OCASIAO) {
        const proposta = sugerirParaOcasiao(real, ocasiao, 4, estilo, agora)
        expect(proposta?.descartados, `${ocasiao} ${estilo}`).toEqual([])
        expect(proposta?.resumo.totalCentavos, `${ocasiao} ${estilo}`).toBeGreaterThan(0)
      }
    }
  })
})

describe('montarComOrcamento', () => {
  it('inclui na ordem enquanto cabe e diz por que o resto ficou fora', () => {
    const montado = montarComOrcamento(
      base,
      vazio(),
      itens('feijão carioca, arroz 5kg, leite, banana, pneu'),
      1500,
      { agora },
    )
    expect(montado.incluidos).toEqual(['feijao carioca', 'leite'])
    expect(montado.totalCentavos).toBe(700 + 480)
    expect(montado.fora).toEqual([
      { rotulo: 'arroz', motivo: expect.stringContaining('não cabe') },
      { rotulo: 'banana', motivo: 'sem preço na base' },
      { rotulo: 'pneu', motivo: expect.stringContaining('não encontrei') },
    ])
    expect(montado.estado.linhas).toHaveLength(2)
    expect(new Set(montado.estado.linhas.map((l) => l.pedido.linhaId)).size).toBe(2)
  })

  it('primeiro item acima do teto: lista vazia e o motivo', () => {
    const montado = montarComOrcamento(base, vazio(), itens('arroz 5kg, leite'), 1000, { agora })
    expect(montado.incluidos).toEqual([])
    expect(montado.estado.linhas).toEqual([])
    expect(montado.totalCentavos).toBe(0)
    expect(montado.fora[0]).toMatchObject({ rotulo: 'arroz' })
  })

  it('o que já está na lista gasta o teto', () => {
    const comArroz = adicionarItens(base, vazio(), itens('arroz 5kg'), 'm0', 'arroz 5kg').estado
    const montado = montarComOrcamento(base, comArroz, itens('leite'), 2100, { agora })
    expect(montado.incluidos).toEqual([])
    expect(montado.totalCentavos).toBe(2000)
  })
})
