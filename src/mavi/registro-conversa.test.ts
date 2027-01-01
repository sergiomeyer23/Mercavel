import { describe, expect, it } from 'vitest'
import { estadoVazio, type EstadoMavi, type PedidoConversa } from './contratos'
import { processarConversa } from './conversa'
import { criarBaseFixture } from './fixtures'
import { criarRastro } from './rastro-conversa'
import { montarRegistro, type RegistroConversa } from './registro-conversa'

const agora = new Date('2026-12-31T12:00:00.000Z')
const base = criarBaseFixture()
const SESSAO = '3f2b8c1e-7a4d-4e5f-9b6a-1c2d3e4f5a6b'
// sem marca pedida, o motor casa com o genérico "mais barato de cada mercado"
const FEIJAO = 'tipo~feijao-carioca~1000g'

function registrar(mensagem: string, parcial: Partial<PedidoConversa> = {}, ativa = true) {
  const pedido: PedidoConversa = {
    versao: 1,
    idMensagem: `m-${mensagem.length}`,
    sessaoId: SESSAO,
    acao: 'mensagem',
    mensagem,
    estado: estadoVazio(agora),
    ...parcial,
  }
  const rastro = criarRastro()
  const resposta = processarConversa(base, pedido, { agora, ativa, rastro })
  return { resposta, registro: montarRegistro(pedido, resposta, rastro) }
}

function registroDe(mensagem: string, estado: EstadoMavi = estadoVazio(agora)): RegistroConversa {
  const { registro } = registrar(mensagem, { estado })
  if (!registro) throw new Error(`esperava registro para "${mensagem}", recebeu null`)
  return registro
}

describe('registro da conversa: o que foi dito, entendido e feito', () => {
  it('lista com item real e item inexistente', () => {
    const { registro, resposta } = registrar('2 feijão carioca 1kg, pneu')
    expect(registro).toMatchObject({
      sessao_id: SESSAO,
      mensagem: '2 feijão carioca 1kg, pneu',
      intencao: 'pedido_produto',
      versao_base: 'fixture-v1',
      interpretacao: {
        origem: 'regras',
        acao: 'montar_lista',
        itens: [
          { termo: 'feijao carioca', quantidade: 2, unidade: 'un', medida: { valor: 1, unidade: 'kg' } },
          { termo: 'pneu', quantidade: 1, unidade: 'un', medida: null },
        ],
      },
      desfecho: {
        entraram: [{ termo: 'feijao carioca', produto_id: FEIJAO, quantidade: 2 }],
        barrados: [{ termo: 'pneu', motivo: 'sem_candidato', alternativas: [] }],
        resposta: resposta.texto,
      },
    })
    expect(registro?.desfecho.entraram[0].rotulo).toContain('Feijão carioca 1 kg')
    expect(registro?.versao_motor).toMatch(/^\d+\.\d+\.\d+\+/)
  })

  it('guarda o texto bruto, sem aparar nem normalizar', () => {
    expect(registroDe('  Feijão CARIOCA 1kg ').mensagem).toBe('  Feijão CARIOCA 1kg ')
  })

  it('nome exato do produto fica como o motor leu, sem passar pelo parser', () => {
    const { interpretacao, desfecho, intencao } = registroDe('Biscoito Recheado Chocolate 130g')
    expect(intencao).toBe('pedido_produto')
    expect(interpretacao.origem).toBe('nome_exato')
    expect(interpretacao.itens).toHaveLength(1)
    expect(desfecho.entraram[0].produto_id).toBe('biscoito-recheado')
  })

  it.each([
    ['quem te criou?', 'papo'],
    ['oi', 'papo'],
    ['como funciona?', 'pergunta'],
    ['qual o preço do feijão carioca 1kg?', 'pergunta'],
    ['limpa a lista', 'comando_lista'],
    ['tira o arroz', 'comando_lista'],
    ['feijão carioca 1kg', 'pedido_produto'],
  ])('intenção de "%s" é %s', (mensagem, esperada) => {
    expect(registroDe(mensagem).intencao).toBe(esperada)
  })

  it('só conta como entrada o que esta mensagem trouxe', () => {
    const { resposta } = registrar('feijão carioca 1kg')
    const segunda = registrar('café pilão 500g', { estado: resposta.estado, idMensagem: 'm-b' }).registro
    expect(segunda?.desfecho.entraram.map((item) => item.produto_id)).toEqual(['cafe-pilao-500g'])
  })

  it('soma em item que já existia aparece como alterado, com antes e depois', () => {
    const { resposta } = registrar('feijão carioca 1kg')
    const { desfecho } = registroDe('2 feijão carioca 1kg', resposta.estado)
    expect(desfecho.entraram).toEqual([])
    expect(desfecho.alterados).toMatchObject([{ produto_id: FEIJAO, quantidade: 3, quantidade_anterior: 1 }])
  })

  it('item tirado da lista aparece em removidos', () => {
    const { resposta } = registrar('feijão carioca 1kg')
    expect(registroDe('tira o feijão', resposta.estado).desfecho.removidos).toEqual(['feijao carioca'])
  })

  it('id de sessão ausente ou fora do formato vira null', () => {
    expect(registrar('oi', { sessaoId: undefined }).registro?.sessao_id).toBeNull()
    expect(registrar('oi', { sessaoId: 'maria@example.com' }).registro?.sessao_id).toBeNull()
  })

  it('não há registro sem mensagem interpretada: recalcular, texto vazio e Mavi desligada', () => {
    expect(registrar('', { acao: 'recalcular', mensagem: null }).registro).toBeNull()
    expect(registrar('   ').registro).toBeNull()
    expect(registrar('feijão', {}, false).registro).toBeNull()
  })
})
