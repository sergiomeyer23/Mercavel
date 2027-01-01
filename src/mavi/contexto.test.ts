import { describe, expect, it } from 'vitest'
import {
  aplicarDesfazer,
  atualizarContextoAposMutacao,
  comContexto,
  comNaoEntendidos,
  contextoDoEstado,
  CONTEXTO_PADRAO,
  resolverReferencia,
} from './contexto'
import { estadoVazio, pedidoConversaSchema, type EstadoMavi, type LinhaMavi } from './contratos'

const agora = new Date('2026-12-31T12:00:00.000Z')

function linha(linhaId: string, termo: string, quantidadeCompra = 1): LinhaMavi {
  return {
    pedido: {
      linhaId,
      textoOriginal: termo,
      termo,
      quantidadeCompra,
      unidadeCompra: 'un',
      marca: null,
      tamanhoEmbalagem: null,
      restricoes: [],
      origem: 'regra',
    },
    estado: { tipo: 'resolvido', produtoId: `${termo}-1`, generico: false, padraoEscolhido: false },
  }
}

const estadoCom = (...linhas: LinhaMavi[]): EstadoMavi => ({ ...estadoVazio(agora), linhas })
const pedidoCom = (estado: EstadoMavi) => ({
  versao: 1,
  idMensagem: 'm1',
  acao: 'mensagem',
  mensagem: 'oi',
  estado,
})

describe('contexto da sessão', () => {
  it('ausente no estado antigo vale como padrão, e o estado continua válido', () => {
    const estado = estadoCom(linha('a', 'leite'))
    expect(estado.contexto).toBeUndefined()
    expect(contextoDoEstado(estado)).toEqual(CONTEXTO_PADRAO)
    expect(pedidoConversaSchema.safeParse(pedidoCom(estado)).success).toBe(true)
  })

  it('preenchido passa no schema; campo a mais é recusado', () => {
    const estado = comContexto(estadoCom(linha('a', 'leite')), {
      ...CONTEXTO_PADRAO,
      ocasiaoPendente: { ocasiao: 'churrasco', pessoas: 5 },
    })
    expect(pedidoConversaSchema.safeParse(pedidoCom(estado)).success).toBe(true)
    const comNome = { ...estado, contexto: { ...estado.contexto, nome: 'Fulano' } } as EstadoMavi
    expect(pedidoConversaSchema.safeParse(pedidoCom(comNome)).success).toBe(false)
  })

  it('contador de não-entendidos é opcional: contexto antigo passa, valor inválido não', () => {
    const comContador = (naoEntendidosSeguidos?: number) =>
      pedidoCom(
        comContexto(estadoCom(linha('a', 'leite')), {
          ...CONTEXTO_PADRAO,
          ...(naoEntendidosSeguidos === undefined ? {} : { naoEntendidosSeguidos }),
        }),
      )
    expect(pedidoConversaSchema.safeParse(comContador()).success).toBe(true)
    expect(pedidoConversaSchema.safeParse(comContador(3)).success).toBe(true)
    expect(pedidoConversaSchema.safeParse(comContador(-1)).success).toBe(false)
    expect(pedidoConversaSchema.safeParse(comContador(1.5)).success).toBe(false)
  })

  it('contar não cria contexto à toa e nunca passa do teto do schema', () => {
    const estado = estadoCom(linha('a', 'leite'))
    expect(comNaoEntendidos(estado, 0).contexto).toBeUndefined()
    const cheio = comNaoEntendidos(estado, 5000)
    expect(pedidoConversaSchema.safeParse(pedidoCom(cheio)).success).toBe(true)
    expect(comNaoEntendidos(cheio, 0).contexto).toEqual(CONTEXTO_PADRAO)
  })
})

describe('resolver referência', () => {
  const leite = linha('a', 'leite')
  const arroz = linha('b', 'arroz')

  it('último é a linha do contexto e, se ela saiu, a última da lista', () => {
    const estado = estadoCom(leite, arroz)
    const apontando = (ultimaLinhaId: string) => comContexto(estado, { ...CONTEXTO_PADRAO, ultimaLinhaId })
    expect(resolverReferencia(apontando('a'), { tipo: 'ultimo' })).toEqual(leite)
    expect(resolverReferencia(apontando('sumiu'), { tipo: 'ultimo' })).toEqual(arroz)
    expect(resolverReferencia(estadoCom(), { tipo: 'ultimo' })).toBeNull()
  })

  it('termo acha a linha; o que não está na lista é null', () => {
    expect(resolverReferencia(estadoCom(leite, arroz), { tipo: 'termo', termo: 'arroz' })).toEqual(arroz)
    expect(resolverReferencia(estadoCom(leite), { tipo: 'termo', termo: 'arroz' })).toBeNull()
  })

  it('termo que casa com duas linhas é ambíguo', () => {
    const estado = estadoCom(linha('a', 'leite integral'), linha('b', 'leite desnatado'))
    expect(resolverReferencia(estado, { tipo: 'termo', termo: 'leite' })).toEqual({ ambigua: true })
  })

  it('mencionado usa o último produto perguntado', () => {
    const estado = comContexto(estadoCom(leite, arroz), {
      ...CONTEXTO_PADRAO,
      ultimoTermoMencionado: 'leite',
    })
    expect(resolverReferencia(estado, { tipo: 'mencionado' })).toEqual(leite)
    expect(resolverReferencia(estadoCom(leite), { tipo: 'mencionado' })).toBeNull()
  })
})

describe('desfazer', () => {
  it('empilha o antes, aponta a última linha e restaura', () => {
    const antes = estadoCom(linha('a', 'leite'))
    const depois = atualizarContextoAposMutacao(
      antes,
      { ...antes, linhas: [...antes.linhas, linha('b', 'arroz')] },
      'adicionei itens',
    )
    expect(contextoDoEstado(depois)).toMatchObject({
      ultimaLinhaId: 'b',
      desfazer: [{ rotulo: 'adicionei itens', linhas: antes.linhas }],
    })
    const voltou = aplicarDesfazer(depois)
    expect(voltou?.linhas).toEqual(antes.linhas)
    expect(voltou && contextoDoEstado(voltou)).toMatchObject({ ultimaLinhaId: 'a', desfazer: [] })
  })

  it('sem mudança não empilha; sem pilha não desfaz', () => {
    const estado = estadoCom(linha('a', 'leite'))
    const igual = atualizarContextoAposMutacao(estado, structuredClone(estado), 'nada')
    expect(contextoDoEstado(igual).desfazer).toEqual([])
    expect(aplicarDesfazer(estado)).toBeNull()
  })

  it('guarda no máximo 10 passos, os mais novos', () => {
    let estado = estadoCom(linha('a', 'leite', 1))
    for (let quantidade = 2; quantidade <= 14; quantidade++) {
      estado = atualizarContextoAposMutacao(
        estado,
        { ...estado, linhas: [linha('a', 'leite', quantidade)] },
        'mudei',
      )
    }
    const { desfazer } = contextoDoEstado(estado)
    expect(desfazer).toHaveLength(10)
    expect(desfazer.map((passo) => passo.linhas[0].pedido.quantidadeCompra)).toEqual([
      4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
    ])
    expect(pedidoConversaSchema.safeParse(pedidoCom(estado)).success).toBe(true)
  })

  it('lista cheia com pilha cabe no corpo de 64 KB que a rota aceita', () => {
    const cheia = (sufixo: number) =>
      Array.from({ length: 60 }, (_, i) => linha(`linha-${i}`, `produto de nome comprido ${i}`, sufixo))
    let estado = estadoCom(...cheia(1))
    for (let passo = 2; passo <= 12; passo++) {
      estado = atualizarContextoAposMutacao(estado, { ...estado, linhas: cheia(passo) }, 'mudei')
    }
    expect(contextoDoEstado(estado).desfazer.length).toBeGreaterThan(0)
    expect(new TextEncoder().encode(JSON.stringify(pedidoCom(estado))).byteLength).toBeLessThan(64 * 1024)
  })
})
