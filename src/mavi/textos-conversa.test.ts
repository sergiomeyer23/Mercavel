import { describe, expect, it } from 'vitest'
import { baseMaviNoServidor } from './base-servidor'
import { estadoVazio, type EstadoMavi, type PedidoConversa } from './contratos'
import { processarConversa } from './conversa'

const base = baseMaviNoServidor()
const agora = new Date('2026-12-31T12:00:00.000Z')

function conversar(mensagem: string, estado: EstadoMavi = estadoVazio(agora), idMensagem = 'm1') {
  const pedido: PedidoConversa = {
    versao: 1,
    idMensagem,
    sessaoId: 'sessao-textos',
    acao: 'mensagem',
    mensagem,
    estado,
  }
  return processarConversa(base, pedido, { agora })
}

// Padrão novo (humanizer, 31/12): confirmação curta, sem repetir o parágrafo
// inteiro a cada item; convite a comparar só quando a lista ganha corpo.
describe('textos da Mavi depois de adicionar', () => {
  it('confirma um item genérico em frase curta, com a linha de tipos em uma frase', () => {
    const resposta = conversar('arroz')
    expect(resposta.texto).toContain('Arroz entrou.')
    expect(resposta.texto).toContain('Peguei o branco, que é o padrão.')
    expect(resposta.texto).toContain('se quiser trocar')
    expect(resposta.texto).not.toContain('montei sua lista de compras')
    expect(resposta.texto).not.toContain('guardada na sua lista')
  })

  it('não repete a mesma fórmula em adições seguidas', () => {
    const primeiro = conversar('café 500g')
    const segundo = conversar('arroz 5kg', primeiro.estado, 'm2')
    expect(primeiro.texto).toContain('Café entrou.')
    expect(segundo.texto).toContain('Coloquei arroz na lista.')
    expect(segundo.texto).not.toContain('Comparar preços')
  })

  it('convite a comparar aparece quando a lista ganha corpo, e não em toda resposta', () => {
    const um = conversar('café 500g')
    const dois = conversar('arroz 5kg', um.estado, 'm2')
    const tres = conversar('feijão carioca 1kg', dois.estado, 'm3')
    expect(tres.texto).toContain('Feijão carioca na lista.')
    expect(tres.texto).toContain('Comparar preços')
    const quatro = conversar('açúcar 1kg', tres.estado, 'm4')
    expect(quatro.texto).not.toContain('Comparar preços')
  })

  it('lista de uma vez confirma os itens e convida uma vez só', () => {
    const resposta = conversar('arroz 5kg, feijão carioca 1kg, 2 leites, café 500g')
    expect(resposta.texto).toContain('entraram.')
    expect(resposta.texto.match(/Comparar preços/g)).toHaveLength(1)
    expect(resposta.texto).not.toContain('R$')
  })
})
