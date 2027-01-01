import { describe, expect, it } from 'vitest'
import { estadoVazio } from './contratos'
import type { EstadoMavi, LinhaMavi } from './contratos'
import {
  formatarCentavos,
  itensParaCesta,
  itensParaListaCompras,
  lerEstadoGuardado,
  sincronizarCesta,
} from './cliente'
import type { LinhaCard } from './contratos'

function linha(parcial: Partial<LinhaMavi['pedido']>, estado: LinhaMavi['estado']): LinhaMavi {
  return {
    pedido: {
      linhaId: 'l1',
      textoOriginal: 'arroz 5kg',
      termo: 'arroz',
      quantidadeCompra: 1,
      unidadeCompra: 'un',
      marca: null,
      tamanhoEmbalagem: null,
      restricoes: [],
      origem: 'regra',
      ...parcial,
    },
    estado,
  }
}

function estadoCom(linhas: LinhaMavi[]): EstadoMavi {
  return { ...estadoVazio(new Date('2026-12-29T12:00:00Z')), linhas }
}

describe('cliente da Mavi (Fase 2)', () => {
  it('formata centavos em reais', () => {
    expect(formatarCentavos(5860)).toBe('R$ 58,60')
    expect(formatarCentavos(0)).toBe('R$ 0,00')
  })

  it('lê estado guardado válido e rejeita lixo', () => {
    const estado = estadoCom([
      linha({}, { tipo: 'resolvido', produtoId: 'arroz-1', generico: false, padraoEscolhido: true }),
    ])
    expect(lerEstadoGuardado(JSON.stringify(estado))?.linhas).toHaveLength(1)
    expect(lerEstadoGuardado('{quebrado')).toBeNull()
    expect(lerEstadoGuardado(JSON.stringify({ versao: 2, linhas: [] }))).toBeNull()
    expect(lerEstadoGuardado(null)).toBeNull()
  })

  it('espelha na cesta só resolvido inteiro, somando repetidos', () => {
    const estado = estadoCom([
      linha(
        { linhaId: 'a', quantidadeCompra: 2 },
        { tipo: 'resolvido', produtoId: 'leite-1', generico: false, padraoEscolhido: true },
      ),
      linha(
        { linhaId: 'b', quantidadeCompra: 1 },
        { tipo: 'resolvido', produtoId: 'leite-1', generico: false, padraoEscolhido: false },
      ),
      linha(
        { linhaId: 'c', quantidadeCompra: 1.5, unidadeCompra: 'kg' },
        { tipo: 'por_kg', corteId: 'picanha', rotulo: 'Picanha' },
      ),
      linha({ linhaId: 'd' }, { tipo: 'ambiguo', opcoes: [] }),
    ])
    expect(itensParaCesta(estado)).toEqual([{ productId: 'leite-1', qtd: 3 }])
  })

  it('lista de compras da Mavi vai sem preço, com nome limpo e unidade', () => {
    const linhaCard = {
      linhaId: 'a',
      rotulo: 'Arroz branco 5 kg (mais barato de cada mercado)',
      quantidadeCompra: 2,
      unidadeCompra: 'un',
      produtoId: 'tipo~arroz-branco~5000g',
    } as LinhaCard
    const itens = itensParaListaCompras([linhaCard])
    expect(itens).toHaveLength(1)
    expect(itens[0]).toMatchObject({
      id: 'mavi-a',
      nome: 'Arroz branco 5 kg',
      quantidade: 2,
      unidade: 'un',
      precoGondola: null,
      produtoId: 'tipo~arroz-branco~5000g',
    })
  })

  it('sincronizar preserva item manual e troca o espelho da Mavi', () => {
    const cesta = [
      { productId: 'manual-1', qtd: 1 },
      { productId: 'arroz-1', qtd: 1 },
    ]
    const anterior = [{ productId: 'arroz-1', qtd: 1 }]
    const novo = [{ productId: 'feijao-1', qtd: 2 }]
    expect(sincronizarCesta(cesta, anterior, novo)).toEqual([
      { productId: 'manual-1', qtd: 1 },
      { productId: 'feijao-1', qtd: 2 },
    ])
  })
})
