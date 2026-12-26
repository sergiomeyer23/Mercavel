import { describe, expect, it } from 'vitest'
import {
  CHAVE_LISTAS_V2,
  CHAVE_LISTA_ATIVA,
  lerColecaoListas,
} from './armazenamento'
import type { StorageLike } from './armazenamento'
import {
  calcularChecksumBackup,
  codificarBackupLista,
  decodificarBackupLista,
  escolherListaParaContinuar,
  PREFIXO_FRAGMENTO_BACKUP,
} from './backup'
import type { ItemListaGenerica, ListaSalva } from './tipos'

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

function item(overrides: Partial<ItemListaGenerica> & { id: string; nome: string }): ItemListaGenerica {
  return {
    quantidade: 1,
    unidade: 'un',
    setor: 'mercearia',
    pego: false,
    precoGondola: null,
    modoPreco: 'unitario',
    ...overrides,
  }
}

describe('escolherListaParaContinuar (home)', () => {
  it('retorna null quando não há listas ou todos os itens estão pegos', () => {
    expect(escolherListaParaContinuar([], 'a')).toBeNull()
    const listas: ListaSalva[] = [
      {
        id: 'a',
        nome: 'Supermercado',
        criadaEm: '2026-12-26T10:00:00.000Z',
        itens: [item({ id: '1', nome: 'Arroz', pego: true })],
      },
    ]
    expect(escolherListaParaContinuar(listas, 'a')).toBeNull()
  })

  it('com várias listas, escolhe a mais recente que ainda tem pendentes e retorna só ID e contagem', () => {
    const listas: ListaSalva[] = [
      {
        id: 'antiga',
        nome: 'Supermercado',
        criadaEm: '2026-12-25T10:00:00.000Z',
        atualizadaEm: '2026-12-26T09:00:00.000Z',
        itens: [
          item({ id: '1', nome: 'Arroz', pego: false }),
          item({ id: '2', nome: 'Feijão', pego: false }),
        ],
      },
      {
        id: 'recente-pendente',
        nome: 'Farmácia',
        criadaEm: '2026-12-26T10:00:00.000Z',
        atualizadaEm: '2026-12-26T12:00:00.000Z',
        itens: [
          item({ id: '3', nome: 'Dipirona', pego: false }),
          item({ id: '4', nome: 'Vitamina C', pego: true }),
          item({ id: '5', nome: 'Protetor solar', pego: false }),
          item({ id: '6', nome: 'Algodão', pego: false }),
        ],
      },
      {
        id: 'mais-recente-vazia',
        nome: 'Pet Shop',
        criadaEm: '2026-12-26T13:00:00.000Z',
        atualizadaEm: '2026-12-26T14:00:00.000Z',
        itens: [item({ id: '7', nome: 'Ração', pego: true })],
      },
    ]

    const res = escolherListaParaContinuar(listas, 'antiga')
    expect(res).toEqual({ listaId: 'recente-pendente', pendentes: 3 })
    expect(Object.keys(res ?? {})).toEqual(['listaId', 'pendentes'])
  })

  it('tolera localStorage corrompido, vazio ou v1 legado sem quebrar', () => {
    const stCorrompido = criarStorageMemoria()
    stCorrompido.setItem(CHAVE_LISTAS_V2, '{json-quebrado')
    stCorrompido.setItem(CHAVE_LISTA_ATIVA, 'nao-e-json')
    const colCorrompida = lerColecaoListas(stCorrompido)
    expect(escolherListaParaContinuar(colCorrompida.listas, colCorrompida.listaAtivaId)).toBeNull()

    const stV1 = criarStorageMemoria()
    stV1.setItem(
      CHAVE_LISTA_ATIVA,
      JSON.stringify({
        schemaVersion: 1,
        dados: [item({ id: 'v1-1', nome: 'Café 500g', pego: false })],
      }),
    )
    const colV1 = lerColecaoListas(stV1)
    expect(escolherListaParaContinuar(colV1.listas, colV1.listaAtivaId)).toEqual({
      listaId: 'supermercado',
      pendentes: 1,
    })
  })
})

describe('codificarBackupLista e decodificarBackupLista', () => {
  it('faz ida e volta preservando nome, data, quantidades decimais, unidades, categorias, pego, preço e produtoId (inclusive item livre)', () => {
    const lista: ListaSalva = {
      id: 'lista-1',
      nome: 'Compra da semana',
      criadaEm: '2026-12-26T10:00:00.000Z',
      itens: [
        item({
          id: '1',
          nome: 'Água mineral',
          quantidade: 2,
          unidade: 'fardo',
          setor: 'bebidas',
          pego: true,
          precoGondola: 15,
          modoPreco: 'unitario',
        }),
        item({
          id: '2',
          nome: 'Picanha bovina',
          quantidade: 1.5,
          unidade: 'kg',
          setor: 'acougue',
          pego: false,
          precoGondola: 89.9,
          modoPreco: 'total',
          produtoId: 'picanha-friboi-kg-abc123',
        }),
        item({
          id: '3',
          nome: 'Item livre sem catálogo',
          quantidade: 3,
          unidade: 'un',
          setor: 'geral',
          pego: false,
          precoGondola: null,
          modoPreco: 'unitario',
        }),
      ],
    }

    const gerado = codificarBackupLista(lista, 'https://www.mercavel.com.br', '2026-12-26T16:30:00.000Z')
    expect(gerado.url.startsWith(`https://www.mercavel.com.br/lista${PREFIXO_FRAGMENTO_BACKUP}v1.`)).toBe(true)
    expect(gerado.totalItens).toBe(3)
    expect(gerado.qtdPendentes).toBe(2)

    const decod = decodificarBackupLista(gerado.url)
    expect(decod.tipo).toBe('valido')
    if (decod.tipo !== 'valido') return

    expect(decod.backup.versao).toBe(1)
    expect(decod.backup.nome).toBe('Compra da semana')
    expect(decod.backup.criadoEm).toBe('2026-12-26T16:30:00Z')
    expect(decod.backup.totalItens).toBe(3)
    expect(decod.backup.qtdPendentes).toBe(2)
    expect(decod.backup.itens).toEqual([
      {
        nome: 'Água mineral',
        quantidade: 2,
        unidade: 'fardo',
        setor: 'bebidas',
        pego: true,
        precoGondola: 15,
        modoPreco: 'unitario',
      },
      {
        nome: 'Picanha bovina',
        quantidade: 1.5,
        unidade: 'kg',
        setor: 'acougue',
        pego: false,
        precoGondola: 89.9,
        modoPreco: 'total',
        produtoId: 'picanha-friboi-kg-abc123',
      },
      {
        nome: 'Item livre sem catálogo',
        quantidade: 3,
        unidade: 'un',
        setor: 'geral',
        pego: false,
        precoGondola: null,
        modoPreco: 'unitario',
      },
    ])
  })

  it('suporta lista de teste com 100 itens com link compacto e importável', () => {
    const cemItens: ItemListaGenerica[] = Array.from({ length: 100 }, (_, i) =>
      item({
        id: `it-${i}`,
        nome: `Produto mercado ${i + 1}`,
        quantidade: i % 3 === 0 ? 1.5 : 2,
        unidade: i % 5 === 0 ? 'fardo' : i % 2 === 0 ? 'kg' : 'un',
        setor: i % 4 === 0 ? 'bebidas' : 'mercearia',
        pego: i % 4 === 0,
        precoGondola: i % 2 === 0 ? 12.5 : null,
      }),
    )
    const lista: ListaSalva = {
      id: 'grande',
      nome: 'Compra do mês',
      criadaEm: '2026-12-26T16:00:00.000Z',
      itens: cemItens,
    }

    const gerado = codificarBackupLista(lista)
    // Registra limite prático confortável para compartilhamento em navegadores/WhatsApp (< 8 KB)
    expect(gerado.url.length).toBeLessThan(8_000)

    const decod = decodificarBackupLista(gerado.fragmento)
    expect(decod.tipo).toBe('valido')
    if (decod.tipo !== 'valido') return
    expect(decod.backup.totalItens).toBe(100)
    expect(decod.backup.qtdPendentes).toBe(75)
    expect(decod.backup.itens[0].unidade).toBe('fardo')
    expect(decod.backup.itens[99].nome).toBe('Produto mercado 100')
  })

  it('rejeita link truncado, adulterado, de versão futura ou com campos fora dos limites', () => {
    const lista: ListaSalva = {
      id: 'x',
      nome: 'Supermercado',
      criadaEm: '2026-12-26T16:00:00.000Z',
      itens: [item({ id: '1', nome: 'Leite', unidade: 'L', setor: 'frios' })],
    }
    const { fragmento } = codificarBackupLista(lista)

    // Sem prefixo
    expect(decodificarBackupLista('')).toEqual({ tipo: 'nenhum' })
    expect(decodificarBackupLista('#outra-coisa')).toEqual({ tipo: 'nenhum' })

    // Truncado (corta últimos 6 caracteres)
    const truncado = decodificarBackupLista(fragmento.slice(0, -6))
    expect(truncado.tipo).toBe('erro')
    if (truncado.tipo === 'erro') expect(truncado.codigo).toBe('corrompido')

    // Adulterado (troca 1 caractere do payload)
    const ultimo = fragmento.slice(-1)
    const alterado = fragmento.slice(0, -1) + (ultimo === 'a' ? 'b' : 'a')
    const resAlt = decodificarBackupLista(alterado)
    expect(resAlt.tipo).toBe('erro')
    if (resAlt.tipo === 'erro') expect(resAlt.codigo).toBe('corrompido')

    // Versão futura
    const futuro = decodificarBackupLista(`${PREFIXO_FRAGMENTO_BACKUP}v2.12345678.abc`)
    expect(futuro.tipo).toBe('erro')
    if (futuro.tipo === 'erro') expect(futuro.codigo).toBe('versao_futura')

    // Payload válido no checksum mas com unidade inválida / quantidade negativa / > 300 itens
    const forjar = (obj: unknown) => {
      const b64 = Buffer.from(JSON.stringify(obj))
        .toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/g, '')
      const cs = calcularChecksumBackup(`v1.${b64}`)
      return `${PREFIXO_FRAGMENTO_BACKUP}v1.${cs}.${b64}`
    }

    expect(
      decodificarBackupLista(
        forjar({ v: 1, n: 'Teste', d: '2026-12-26T16:00:00Z', it: [['Arroz', 1, 'tonelada', 'mercearia', 0]] }),
      ).tipo,
    ).toBe('erro')

    expect(
      decodificarBackupLista(
        forjar({ v: 1, n: 'Teste', d: '2026-12-26T16:00:00Z', it: [['Arroz', -5, 'un', 'mercearia', 0]] }),
      ).tipo,
    ).toBe('erro')

    expect(
      decodificarBackupLista(
        forjar({
          v: 1,
          n: 'Teste',
          d: '2026-12-26T16:00:00Z',
          it: Array.from({ length: 301 }, (_, i) => [`Item ${i}`, 1, 'un', 'geral', 0]),
        }),
      ).tipo,
    ).toBe('erro')
  })
})
