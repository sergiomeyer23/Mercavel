import { describe, expect, it, vi } from 'vitest'
import {
  CHAVE_FILA_SYNC,
  CHAVE_HISTORICO,
  CHAVE_LISTA_ATIVA,
  enfileirarSync,
  lerFilaSync,
  lerHistoricoCompras,
  lerListaAtiva,
  registrarCompraNoHistorico,
  removerDaFilaSync,
  salvarListaAtiva,
} from './armazenamento'
import type { StorageLike } from './armazenamento'
import {
  calcularConferenciaCaixa,
  parsearPrecoBr,
  prepararReusoLista,
  resumoListaAtiva,
  subtotalGondolaItem,
  validarPayloadCompra,
} from './calculos'
import { salvarEEnfileirarCompra, sincronizarFilaPendente } from './sincronizacao'
import type { CompraFechada, ItemListaGenerica } from './tipos'

function criarStorageMemoria(): StorageLike & { mapa: Map<string, string> } {
  const mapa = new Map<string, string>()
  return {
    mapa,
    getItem: (k) => mapa.get(k) ?? null,
    setItem: (k, v) => {
      mapa.set(k, v)
    },
    removeItem: (k) => {
      mapa.delete(k)
    },
  }
}

const UUID_1 = '11111111-1111-4111-8111-111111111111'
const UUID_2 = '22222222-2222-4222-8222-222222222222'

function compraExemplo(overrides: Partial<CompraFechada> = {}): CompraFechada {
  return {
    clientUuid: UUID_1,
    idAnonimo: 'anon-123',
    mercadoSlug: 'muffato',
    mercadoNome: 'Super Muffato',
    itens: [
      {
        nomeItem: 'Arroz 5kg',
        quantidade: 1,
        modoPreco: 'unitario',
        precoGondola: 24.9,
        precoCaixa: 24.9,
        subtotalGondola: 24.9,
        subtotalCaixa: 24.9,
        divergente: false,
        divergenciaValor: 0,
      },
      {
        nomeItem: 'Leite Integral 1L',
        quantidade: 3,
        modoPreco: 'unitario',
        precoGondola: 4.5,
        precoCaixa: 5.2,
        subtotalGondola: 13.5,
        subtotalCaixa: 15.6,
        divergente: true,
        divergenciaValor: 2.1,
      },
    ],
    totalGondola: 38.4,
    totalCaixaInformado: null,
    totalCaixa: 40.5,
    divergenciaItens: 2.1,
    divergenciaTotal: 2.1,
    qtdItens: 2,
    qtdDivergentes: 1,
    fechadaEm: '2026-12-25T20:00:00.000Z',
    statusSync: 'pendente',
    ...overrides,
  }
}

describe('parsearPrecoBr e subtotalGondolaItem', () => {
  it('aceita vírgula, ponto, R$ e milhar e rejeita valores inválidos ou acima do limite', () => {
    expect(parsearPrecoBr('12,90')).toBe(12.9)
    expect(parsearPrecoBr('12.90')).toBe(12.9)
    expect(parsearPrecoBr('R$ 1.234,56')).toBe(1234.56)
    expect(parsearPrecoBr('0')).toBe(0)
    expect(parsearPrecoBr('')).toBeNull()
    expect(parsearPrecoBr('-5,00')).toBeNull()
    expect(parsearPrecoBr('abc')).toBeNull()
    expect(parsearPrecoBr('999999,99')).toBeNull()
  })

  it('calcula subtotal corretamente para preço unitário e preço total do item', () => {
    expect(subtotalGondolaItem({ quantidade: 3, precoGondola: 4.99, modoPreco: 'unitario' })).toBe(14.97)
    expect(subtotalGondolaItem({ quantidade: 3, precoGondola: 14.97, modoPreco: 'total' })).toBe(14.97)
    expect(subtotalGondolaItem({ quantidade: 2, precoGondola: null, modoPreco: 'unitario' })).toBe(0)
  })
})

describe('resumoListaAtiva', () => {
  it('separa itens pegos, total do carrinho e itens sem preço', () => {
    const itens: ItemListaGenerica[] = [
      { id: '1', nome: 'Arroz 5kg', quantidade: 1, pego: true, precoGondola: 25, modoPreco: 'unitario' },
      { id: '2', nome: 'Leite', quantidade: 4, pego: true, precoGondola: 4.5, modoPreco: 'unitario' },
      { id: '3', nome: 'Pão francês', quantidade: 1, pego: true, precoGondola: null, modoPreco: 'unitario' },
      { id: '4', nome: 'Café 500g', quantidade: 1, pego: false, precoGondola: 22.9, modoPreco: 'unitario' },
    ]
    expect(resumoListaAtiva(itens)).toEqual({
      totalItens: 4,
      qtdPegos: 3,
      totalGondolaPegos: 43,
      totalGondolaLista: 65.9,
      pegosSemPreco: 1,
      itensSemPreco: 1,
    })
  })
})

describe('calcularConferenciaCaixa', () => {
  it('calcula divergência por item e total quando o caixa cobra a mais ou a menos', () => {
    const res = calcularConferenciaCaixa(
      [
        {
          id: '1',
          nome: 'Arroz 5kg',
          quantidade: 1,
          modoPreco: 'unitario',
          precoGondola: 24.9,
          divergenteNoCaixa: false,
          precoCaixa: null,
        },
        {
          id: '2',
          nome: 'Leite Integral',
          quantidade: 3,
          modoPreco: 'unitario',
          precoGondola: 4.5,
          divergenteNoCaixa: true,
          precoCaixa: 5.2,
        },
        {
          id: '3',
          nome: 'Detergente',
          quantidade: 2,
          modoPreco: 'total',
          precoGondola: 6,
          divergenteNoCaixa: true,
          precoCaixa: 5,
        },
      ],
      null,
    )

    expect(res.totalGondola).toBe(44.4)
    expect(res.totalCaixa).toBe(45.5)
    expect(res.divergenciaItens).toBe(1.1)
    expect(res.divergenciaTotal).toBe(1.1)
    expect(res.qtdDivergentes).toBe(2)
    expect(res.itens[1].divergenciaValor).toBe(2.1)
    expect(res.itens[2].divergenciaValor).toBe(-1)
    expect(res.diferencaCupomVsItens).toBeNull()
  })

  it('usa o total informado no cupom para a divergência total e calcula a diferença não explicada', () => {
    const res = calcularConferenciaCaixa(
      [
        {
          id: '1',
          nome: 'Café 500g',
          quantidade: 1,
          modoPreco: 'unitario',
          precoGondola: 20,
          divergenteNoCaixa: false,
          precoCaixa: null,
        },
      ],
      23.5,
    )
    expect(res.totalGondola).toBe(20)
    expect(res.totalCaixa).toBe(23.5)
    expect(res.divergenciaTotal).toBe(3.5)
    expect(res.diferencaCupomVsItens).toBe(3.5)
    expect(res.qtdDivergentes).toBe(0)
  })
})

describe('prepararReusoLista', () => {
  it('zera os checks e mantém os preços anteriores como referência visual', () => {
    let seq = 0
    const reusada = prepararReusoLista(compraExemplo(), () => `novo-${++seq}`)
    expect(reusada).toEqual([
      {
        id: 'novo-1',
        nome: 'Arroz 5kg',
        quantidade: 1,
        pego: false,
        precoGondola: null,
        modoPreco: 'unitario',
        precoAnterior: 24.9,
      },
      {
        id: 'novo-2',
        nome: 'Leite Integral 1L',
        quantidade: 3,
        pego: false,
        precoGondola: null,
        modoPreco: 'unitario',
        precoAnterior: 5.2,
      },
    ])
  })
})

describe('validarPayloadCompra', () => {
  it('aceita compra válida e formata os campos do RPC do Supabase', () => {
    const res = validarPayloadCompra(compraExemplo())
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.payload.p_client_uuid).toBe(UUID_1)
      expect(res.payload.p_mercado_slug).toBe('muffato')
      expect(res.payload.p_qtd_itens).toBe(2)
      expect(res.payload.p_qtd_divergentes).toBe(1)
      expect(res.payload.p_itens[1]).toEqual({
        nome_item: 'Leite Integral 1L',
        quantidade: 3,
        preco_gondola: 4.5,
        preco_caixa: 5.2,
        divergente: true,
        divergencia_valor: 2.1,
      })
    }
  })

  it('rejeita UUID inválido, mercado vazio ou lista sem itens', () => {
    expect(validarPayloadCompra(compraExemplo({ clientUuid: 'nao-e-uuid' })).ok).toBe(false)
    expect(validarPayloadCompra(compraExemplo({ mercadoNome: '   ' })).ok).toBe(false)
    expect(validarPayloadCompra(compraExemplo({ itens: [] })).ok).toBe(false)
    expect(validarPayloadCompra(compraExemplo({ totalGondola: -10 })).ok).toBe(false)
  })
})

describe('armazenamento local-first e fila idempotente', () => {
  it('salva e lê lista com envelope versionado e ignora JSON corrompido', () => {
    const storage = criarStorageMemoria()
    const itens: ItemListaGenerica[] = [
      { id: 'a', nome: 'Feijão 1kg', quantidade: 2, pego: true, precoGondola: 8.5, modoPreco: 'unitario' },
    ]
    salvarListaAtiva(itens, storage)
    const bruto = JSON.parse(storage.getItem(CHAVE_LISTA_ATIVA) ?? '{}') as { schemaVersion: number }
    expect(bruto.schemaVersion).toBe(1)
    expect(lerListaAtiva(storage)).toEqual(itens)

    storage.setItem(CHAVE_LISTA_ATIVA, '{corrompido')
    expect(lerListaAtiva(storage)).toEqual([])
  })

  it('enfileira e registra no histórico de forma idempotente pelo mesmo clientUuid', () => {
    const storage = criarStorageMemoria()
    const c1 = compraExemplo({ clientUuid: UUID_1 })
    const c2 = compraExemplo({ clientUuid: UUID_2, mercadoNome: 'Irani Supermercados', mercadoSlug: 'irani' })

    registrarCompraNoHistorico(c1, storage)
    registrarCompraNoHistorico(c1, storage)
    registrarCompraNoHistorico(c2, storage)
    expect(lerHistoricoCompras(storage).map((c) => c.clientUuid)).toEqual([UUID_2, UUID_1])

    enfileirarSync(c1, storage)
    enfileirarSync(c1, storage)
    enfileirarSync(c2, storage)
    expect(lerFilaSync(storage)).toHaveLength(2)

    removerDaFilaSync(UUID_1, storage)
    expect(lerFilaSync(storage).map((c) => c.clientUuid)).toEqual([UUID_2])
    expect(storage.getItem(CHAVE_HISTORICO)).toBeTruthy()
    expect(storage.getItem(CHAVE_FILA_SYNC)).toBeTruthy()
  })
})

describe('sincronizacao offline-first', () => {
  it('mantém na fila quando está offline ou dá erro transitório e sincroniza ao reconectar sem duplicar', async () => {
    const storage = criarStorageMemoria()
    const c1 = compraExemplo({ clientUuid: UUID_1 })
    const transporte = vi.fn()

    // 1. Offline no mercado: salva localmente e mantém na fila sem chamar transporte
    const rOffline = await salvarEEnfileirarCompra(c1, {
      storage,
      transporte,
      online: false,
      remotoAtivo: true,
    })
    expect(rOffline.sync.modo).toBe('offline')
    expect(rOffline.sync.pendentes).toBe(1)
    expect(transporte).not.toHaveBeenCalled()
    expect(lerHistoricoCompras(storage)[0].statusSync).toBe('pendente')

    // 2. Reconectou mas servidor falhou transitoriamente: permanece pendente
    transporte.mockResolvedValueOnce({ ok: false, motivo: 'timeout' })
    const rFalha = await sincronizarFilaPendente({ storage, transporte, online: true, remotoAtivo: true })
    expect(rFalha.enviadas).toBe(0)
    expect(rFalha.pendentes).toBe(1)
    expect(lerFilaSync(storage)).toHaveLength(1)

    // 3. Próxima tentativa retorna duplicado (idempotência do servidor): limpa fila e marca sincronizada
    transporte.mockResolvedValueOnce({ ok: true, duplicado: true })
    const rOk = await sincronizarFilaPendente({ storage, transporte, online: true, remotoAtivo: true })
    expect(rOk.enviadas).toBe(1)
    expect(rOk.pendentes).toBe(0)
    expect(lerFilaSync(storage)).toHaveLength(0)
    expect(lerHistoricoCompras(storage)[0].statusSync).toBe('sincronizada')
  })

  it('funciona 100% localmente sem erro quando Supabase está desativado', async () => {
    const storage = criarStorageMemoria()
    const res = await salvarEEnfileirarCompra(compraExemplo(), {
      storage,
      remotoAtivo: false,
      online: true,
    })
    expect(res.sync.modo).toBe('local')
    expect(res.compra.statusSync).toBe('local')
    expect(lerHistoricoCompras(storage)).toHaveLength(1)
    expect(lerHistoricoCompras(storage)[0].statusSync).toBe('local')
  })
})
