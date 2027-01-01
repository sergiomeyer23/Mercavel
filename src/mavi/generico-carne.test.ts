import { describe, expect, it } from 'vitest'
import { baseMaviNoServidor } from './base-servidor'
import { contextoDoEstado } from './contexto'
import { estadoVazio, type EstadoMavi, type PedidoConversa } from './contratos'
import { processarConversa } from './conversa'
import { PERGUNTAS_DOS_GENERICOS } from './generico-carne'

// Genérico de carne não é chute: "frango" caía em fígado de frango, "carne" num
// produto pronto da Vapza e "bife" não entrava. Agora os três viram uma pergunta
// curta e a resposta adiciona o item certo. Base real: as opções precisam
// existir nela de verdade.

const base = baseMaviNoServidor()
const agora = new Date('2027-01-01T12:00:00.000Z')

function conversar(mensagem: string, estado: EstadoMavi = estadoVazio(agora), idMensagem = 'm1') {
  const pedido: PedidoConversa = {
    versao: 1,
    idMensagem,
    acao: 'mensagem',
    mensagem,
    estado,
  }
  return processarConversa(base, pedido, { agora })
}

describe('frango genérico', () => {
  it('pergunta em vez de cair no fígado, e a lista não ganha item', () => {
    const resposta = conversar('frango')
    expect(resposta.texto).toBe(PERGUNTAS_DOS_GENERICOS.frango.pergunta)
    expect(resposta.estado.linhas).toHaveLength(0)
    expect(contextoDoEstado(resposta.estado).genericoPendente?.generico).toBe('frango')
  })

  it('resposta "peito" adiciona o filé de peito, não o fígado', () => {
    const pergunta = conversar('frango')
    const resposta = conversar('peito', pergunta.estado, 'm2')
    expect(resposta.estado.linhas).toHaveLength(1)
    const [linha] = resposta.estado.linhas
    expect(linha.pedido.termo).toBe('file de peito de frango')
    expect(linha.estado.tipo).toBe('por_kg')
    if (linha.estado.tipo === 'por_kg') expect(linha.estado.corteId).toBe('frango-file-de-peito')
    expect(contextoDoEstado(resposta.estado).genericoPendente).toBeNull()
  })

  it('resposta "inteiro" adiciona o frango inteiro e "coxa" adiciona a coxa', () => {
    const inteiro = conversar('inteiro', conversar('frango').estado, 'm2')
    expect(inteiro.estado.linhas[0].estado).toMatchObject({ tipo: 'por_kg', corteId: 'frango-inteiro' })
    const coxa = conversar('coxa', conversar('quero frango').estado, 'm2')
    expect(coxa.estado.linhas[0].estado).toMatchObject({ tipo: 'por_kg', corteId: 'frango-coxa' })
  })

  it('quantidade da pergunta entra com a resposta: "1 kg de frango" + "inteiro"', () => {
    const pergunta = conversar('1 kg de frango')
    expect(pergunta.estado.linhas).toHaveLength(0)
    const resposta = conversar('inteiro', pergunta.estado, 'm2')
    const [linha] = resposta.estado.linhas
    expect(linha.pedido.quantidadeCompra).toBe(1)
    expect(linha.pedido.unidadeCompra).toBe('kg')
  })
})

describe('carne genérica', () => {
  it('pergunta em vez de cair no produto pronto, e a lista não ganha item', () => {
    const resposta = conversar('carne')
    expect(resposta.texto).toBe(PERGUNTAS_DOS_GENERICOS.carne.pergunta)
    expect(resposta.estado.linhas).toHaveLength(0)
  })

  it('resposta "moída" adiciona a carne moída por quilo', () => {
    const resposta = conversar('moída', conversar('carne').estado, 'm2')
    const [linha] = resposta.estado.linhas
    expect(linha.estado).toMatchObject({ tipo: 'por_kg', corteId: 'boi-carne-moida' })
  })

  it('resposta "bife" adiciona o patinho e "pedaço" adiciona o acém', () => {
    const bife = conversar('bife', conversar('carne').estado, 'm2')
    expect(bife.estado.linhas[0].estado).toMatchObject({ tipo: 'por_kg', corteId: 'boi-patinho' })
    const pedaco = conversar('pedaço', conversar('2 kg de carne').estado, 'm2')
    expect(pedaco.estado.linhas[0].estado).toMatchObject({ tipo: 'por_kg', corteId: 'boi-acem' })
    expect(pedaco.estado.linhas[0].pedido.quantidadeCompra).toBe(2)
    expect(pedaco.estado.linhas[0].pedido.unidadeCompra).toBe('kg')
  })
})

describe('bife genérico', () => {
  it('pergunta de qual carne, e a lista não ganha item', () => {
    const resposta = conversar('bife')
    expect(resposta.texto).toBe(PERGUNTAS_DOS_GENERICOS.bife.pergunta)
    expect(resposta.estado.linhas).toHaveLength(0)
  })

  it('resposta "de boi" adiciona o patinho, "de frango" o filé e "de porco" a bisteca', () => {
    const boi = conversar('de boi', conversar('bife').estado, 'm2')
    expect(boi.estado.linhas[0].estado).toMatchObject({ tipo: 'por_kg', corteId: 'boi-patinho' })
    const frango = conversar('de frango', conversar('bife').estado, 'm2')
    expect(frango.estado.linhas[0].pedido.termo).toBe('file de frango')
    expect(frango.estado.linhas[0].estado.tipo).toBe('resolvido')
    const porco = conversar('de porco', conversar('bife').estado, 'm2')
    expect(porco.estado.linhas[0].estado).toMatchObject({ tipo: 'por_kg', corteId: 'porco-bisteca' })
  })
})

describe('o que não é pedido do genérico não vira pergunta', () => {
  it('"quanto custa o frango?" segue como pergunta de preço, sem pendência', () => {
    const resposta = conversar('quanto custa o frango?')
    expect(contextoDoEstado(resposta.estado).genericoPendente).toBeNull()
    expect(resposta.texto).not.toBe(PERGUNTAS_DOS_GENERICOS.frango.pergunta)
  })

  it('"fígado de frango" específico entra direto, sem pergunta', () => {
    const resposta = conversar('fígado de frango')
    expect(resposta.estado.linhas).toHaveLength(1)
    expect(contextoDoEstado(resposta.estado).genericoPendente).toBeNull()
  })

  it('recusa fecha a pendência sem adicionar nada', () => {
    const resposta = conversar('não', conversar('frango').estado, 'm2')
    expect(resposta.estado.linhas).toHaveLength(0)
    expect(contextoDoEstado(resposta.estado).genericoPendente).toBeNull()
  })

  it('outro item da frase entra e só o genérico espera: "arroz e frango"', () => {
    const resposta = conversar('arroz e frango')
    expect(resposta.estado.linhas.map((linha) => linha.pedido.termo)).toEqual(['arroz'])
    expect(resposta.texto).toContain(PERGUNTAS_DOS_GENERICOS.frango.pergunta)
    const completa = conversar('coxa', resposta.estado, 'm2')
    expect(completa.estado.linhas).toHaveLength(2)
  })
})
