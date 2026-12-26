import { describe, expect, it, vi } from 'vitest'
import {
  CHAVE_FILA_SYNC,
  CHAVE_HISTORICO,
  CHAVE_LISTA_ATIVA,
  CHAVE_LISTAS_V2,
  enfileirarSync,
  lerColecaoListas,
  lerFilaSync,
  lerHistoricoCompras,
  lerListaAtiva,
  registrarCompraNoHistorico,
  removerDaFilaSync,
  salvarColecaoListas,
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
import {
  agruparItensPorSetor,
  formatarListaParaCompartilhar,
  formatarQuantidadeExtenso,
  formatarQuantidadeUnidade,
  sugerirSetor,
  sugerirUnidade,
  UNIDADES_ITEM,
} from './setores'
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

describe('setores, unidades, múltiplas listas e compartilhamento (adaptação Suas Compras)', () => {
  it('mantém ordem intuitiva das unidades com fardo, singular/plural e cálculo decimal', () => {
    expect(UNIDADES_ITEM.map((u) => u.id)).toEqual([
      'un',
      'kg',
      'L',
      'fardo',
      'pct',
      'cx',
      'g',
      'ml',
      'gf',
      'dz',
    ])
    expect(formatarQuantidadeUnidade(1, 'fardo')).toBe('1 fardo')
    expect(formatarQuantidadeUnidade(2, 'fardo')).toBe('2 fardos')
    expect(formatarQuantidadeExtenso(1, 'fardo')).toBe('1 fardo')
    expect(formatarQuantidadeExtenso(2, 'fardo')).toBe('2 fardos')
    expect(formatarQuantidadeUnidade(1.5, 'kg')).toBe('1,5 kg')
    expect(formatarQuantidadeUnidade(2, 'L')).toBe('2 L')
    expect(formatarQuantidadeUnidade(1, 'un')).toBe('1 un')
    expect(subtotalGondolaItem({ quantidade: 2, precoGondola: 15, modoPreco: 'unitario' })).toBe(30)
    expect(subtotalGondolaItem({ quantidade: 1.5, precoGondola: 60, modoPreco: 'unitario' })).toBe(90)

    const conf = calcularConferenciaCaixa(
      [
        {
          id: 'agua-1',
          nome: 'Água mineral',
          quantidade: 2,
          unidade: 'fardo',
          setor: 'bebidas',
          modoPreco: 'unitario',
          precoGondola: 15,
          divergenteNoCaixa: true,
          precoCaixa: 16.5,
        },
      ],
      null,
    )
    expect(conf.totalGondola).toBe(30)
    expect(conf.totalCaixa).toBe(33)
    expect(conf.divergenciaTotal).toBe(3)
    expect(conf.itens[0].unidade).toBe('fardo')
    expect(conf.itens[0].setor).toBe('bebidas')
  })

  it('sugere unidade suavemente sem disparar falsos positivos em nomes de embalagem', () => {
    expect(sugerirUnidade('Fardo de água')).toBe('fardo')
    expect(sugerirUnidade('Água mineral fardo')).toBe('fardo')
    expect(sugerirUnidade('Picanha kg')).toBe('kg')
    expect(sugerirUnidade('Carne por quilo')).toBe('kg')
    expect(sugerirUnidade('Leite 1 litro')).toBe('L')
    expect(sugerirUnidade('Suco 2 litros')).toBe('L')
    expect(sugerirUnidade('Ovos dúzia')).toBe('dz')
    expect(sugerirUnidade('Arroz 5kg')).toBeNull()
    expect(sugerirUnidade('Leite Integral 1L')).toBeNull()
    expect(sugerirUnidade('Água mineral')).toBeNull()
  })

  it('classifica produtos nas categorias corretas de forma determinística (incluindo água/bebidas) e usa contexto da lista', () => {
    expect(sugerirSetor('Picanha bovina')).toBe('acougue')
    expect(sugerirSetor('Banana prata')).toBe('hortifruti')
    expect(sugerirSetor('Pão francês')).toBe('padaria')
    expect(sugerirSetor('Leite Integral 1L')).toBe('frios')
    expect(sugerirSetor('Arroz 5kg')).toBe('mercearia')
    expect(sugerirSetor('Molho de tomate')).toBe('mercearia')
    expect(sugerirSetor('Leite condensado')).toBe('mercearia')
    expect(sugerirSetor('Água')).toBe('bebidas')
    expect(sugerirSetor('Água mineral')).toBe('bebidas')
    expect(sugerirSetor('Fardo de água')).toBe('bebidas')
    expect(sugerirSetor('Refrigerante')).toBe('bebidas')
    expect(sugerirSetor('Suco de laranja')).toBe('bebidas')
    expect(sugerirSetor('Cerveja Heineken 350ml')).toBe('bebidas')
    expect(sugerirSetor('Detergente neutro')).toBe('limpeza')
    expect(sugerirSetor('Água sanitária')).toBe('limpeza')
    expect(sugerirSetor('Água oxigenada')).toBe('farmacia')
    expect(sugerirSetor('Papel higiênico folha dupla')).toBe('higiene')
    expect(sugerirSetor('Dipirona gotas')).toBe('farmacia')
    expect(sugerirSetor('Ração adulto')).toBe('pet')
    expect(sugerirSetor('Item avulso', 'Farmácia')).toBe('farmacia')
    expect(sugerirSetor('Item avulso', 'Supermercado')).toBe('geral')
  })

  it('agrupa itens na ordem natural de corredores e calcula pendentes por setor', () => {
    const itens: ItemListaGenerica[] = [
      { id: '1', nome: 'Cerveja', quantidade: 6, unidade: 'gf', setor: 'bebidas', pego: false, precoGondola: 5, modoPreco: 'unitario' },
      { id: '2', nome: 'Picanha', quantidade: 1.5, unidade: 'kg', setor: 'acougue', pego: true, precoGondola: 59.9, modoPreco: 'unitario' },
      { id: '3', nome: 'Banana', quantidade: 1, unidade: 'dz', setor: 'hortifruti', pego: false, precoGondola: 8, modoPreco: 'unitario' },
      { id: '4', nome: 'Água mineral', quantidade: 2, unidade: 'fardo', setor: 'bebidas', pego: true, precoGondola: 15, modoPreco: 'unitario' },
    ]
    const grupos = agruparItensPorSetor(itens)
    expect(grupos.map((g) => g.setor)).toEqual(['hortifruti', 'acougue', 'bebidas'])
    expect(grupos[2].qtdPegos).toBe(1)
    expect(grupos[2].qtdPendentes).toBe(1)
    expect(formatarQuantidadeUnidade(6, 'gf')).toBe('6 gf')
    expect(formatarQuantidadeUnidade(2, 'fardo')).toBe('2 fardos')
  })

  it('gera texto organizado por categoria para compartilhar no WhatsApp preservando unidades e filtro apenasPendentes', () => {
    const itens: ItemListaGenerica[] = [
      { id: '1', nome: 'Picanha', quantidade: 1.5, unidade: 'kg', setor: 'acougue', pego: false, precoGondola: 60, modoPreco: 'unitario' },
      { id: '2', nome: 'Água mineral', quantidade: 2, unidade: 'fardo', setor: 'bebidas', pego: true, precoGondola: 15, modoPreco: 'unitario' },
    ]
    const completo = formatarListaParaCompartilhar('Churrasco', itens, false)
    expect(completo).toContain('Lista de compras: Churrasco (Mercavel)')
    expect(completo).toContain('*Açougue e Peixaria*')
    expect(completo).toContain('☐ 1,5 kg Picanha — R$ 90,00')
    expect(completo).toContain('*Bebidas*')
    expect(completo).toContain('☑ 2 fardos Água mineral — R$ 30,00')

    const soPendentes = formatarListaParaCompartilhar('Churrasco', itens, true)
    expect(soPendentes).toContain('Picanha')
    expect(soPendentes).not.toContain('Água mineral')
  })

  it('migra automaticamente a lista v1 para múltiplas listas v2 sem perder itens e preserva unidade fardo', () => {
    const storage = criarStorageMemoria()
    salvarListaAtiva(
      [{ id: 'legado-1', nome: 'Arroz 5kg', quantidade: 2, pego: false, precoGondola: 24.9, modoPreco: 'unitario' }],
      storage,
    )

    const migrada = lerColecaoListas(storage)
    expect(migrada.listas).toHaveLength(1)
    expect(migrada.listas[0].nome).toBe('Supermercado')
    expect(migrada.listas[0].itens[0].setor).toBe('mercearia')
    expect(migrada.listas[0].itens[0].unidade).toBe('un')

    // Salva múltiplas listas em v2 incluindo unidade fardo e verifica leitura
    salvarColecaoListas(
      {
        listaAtivaId: 'farmacia-1',
        listas: [
          {
            ...migrada.listas[0],
            itens: [
              ...migrada.listas[0].itens,
              { id: 'agua-fardo', nome: 'Água mineral', quantidade: 2, unidade: 'fardo', setor: 'bebidas', pego: false, precoGondola: 15, modoPreco: 'unitario' },
            ],
          },
          {
            id: 'farmacia-1',
            nome: 'Farmácia',
            criadaEm: '2026-12-26T00:00:00.000Z',
            itens: [{ id: 'f1', nome: 'Dipirona', quantidade: 1, unidade: 'cx', setor: 'farmacia', pego: false, precoGondola: null, modoPreco: 'unitario' }],
          },
        ],
      },
      storage,
    )
    const lida = lerColecaoListas(storage)
    expect(lida.listas).toHaveLength(2)
    expect(lida.listaAtivaId).toBe('farmacia-1')
    expect(lida.listas[0].itens[1].unidade).toBe('fardo')
    expect(lida.listas[1].itens[0].unidade).toBe('cx')
    expect(storage.getItem(CHAVE_LISTAS_V2)).toBeTruthy()
  })

  it('preserva campos desconhecidos na v2 e recusa gravar por cima de uma versão futura', () => {
    const storage = criarStorageMemoria()
    const nova = {
      schemaVersion: 2,
      extensaoEnvelope: true,
      dados: {
        listaAtivaId: 'teste',
        extensaoColecao: 'manter',
        listas: [{
          id: 'teste',
          nome: 'Supermercado',
          extensaoLista: 8,
          itens: [{ id: 'arroz', nome: 'Arroz', quantidade: 1, precoAnterior: 9.99, extensaoItem: [1, 2] }],
        }],
      },
    }
    storage.setItem(CHAVE_LISTAS_V2, JSON.stringify(nova))
    const colecao = lerColecaoListas(storage)
    const item = colecao.listas[0].itens[0]
    colecao.listas[0].itens[0] = { ...item, pego: true, precoAnterior: undefined }
    expect(salvarColecaoListas(colecao, storage)).toBe(true)
    const salva = JSON.parse(storage.getItem(CHAVE_LISTAS_V2)!)
    expect(salva).toMatchObject({
      extensaoEnvelope: true,
      dados: {
        extensaoColecao: 'manter',
        listas: [{ extensaoLista: 8, itens: [{ extensaoItem: [1, 2], pego: true }] }],
      },
    })
    expect(salva.dados.listas[0].itens[0]).not.toHaveProperty('precoAnterior')

    const futura = JSON.stringify({ ...nova, schemaVersion: 3 })
    storage.setItem(CHAVE_LISTAS_V2, futura)
    const legado = storage.getItem(CHAVE_LISTA_ATIVA)
    expect(salvarColecaoListas(colecao, storage)).toBe(false)
    expect(storage.getItem(CHAVE_LISTAS_V2)).toBe(futura)
    expect(storage.getItem(CHAVE_LISTA_ATIVA)).toBe(legado)
  })

  it('preserva unidade fardo e setor ao reusar compra fechada do histórico e mantém contrato Supabase', () => {
    const compra = compraExemplo({
      itens: [
        {
          nomeItem: 'Água mineral',
          quantidade: 2,
          unidade: 'fardo',
          setor: 'bebidas',
          modoPreco: 'unitario',
          precoGondola: 15,
          precoCaixa: 16,
          subtotalGondola: 30,
          subtotalCaixa: 32,
          divergente: true,
          divergenciaValor: 2,
        },
      ],
      totalGondola: 30,
      totalCaixa: 32,
      divergenciaItens: 2,
      divergenciaTotal: 2,
      qtdItens: 1,
      qtdDivergentes: 1,
    })
    const reusada = prepararReusoLista(compra, () => 'reuso-1')
    expect(reusada[0].unidade).toBe('fardo')
    expect(reusada[0].setor).toBe('bebidas')
    expect(reusada[0].precoAnterior).toBe(16)

    const validacao = validarPayloadCompra(compra)
    expect(validacao.ok).toBe(true)
    if (validacao.ok) {
      expect(validacao.payload.p_itens[0]).toEqual({
        nome_item: 'Água mineral',
        quantidade: 2,
        preco_gondola: 15,
        preco_caixa: 16,
        divergente: true,
        divergencia_valor: 2,
      })
    }
  })
})
