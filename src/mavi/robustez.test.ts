import { describe, expect, it } from 'vitest'
import { baseMaviNoServidor } from './base-servidor'
import { estadoVazio, type EstadoMavi, type LinhaMavi, type PedidoConversa } from './contratos'
import { processarConversa } from './conversa'

const agora = new Date('2026-12-31T12:00:00.000Z')

function conversar(mensagem: string, estado: EstadoMavi = estadoVazio(agora), idMensagem = 'm1') {
  const pedido: PedidoConversa = {
    versao: 1,
    idMensagem,
    sessaoId: 'sessao-teste',
    acao: 'mensagem',
    mensagem,
    estado,
  }
  return processarConversa(baseMaviNoServidor(), pedido, { agora })
}

const linhasDe = (mensagem: string) => conversar(mensagem).estado.linhas
const termosDe = (estado: EstadoMavi) => estado.linhas.map((linha) => linha.pedido.termo)

function resumo({ estado }: LinhaMavi): string {
  if (estado.tipo === 'resolvido') return estado.produtoId
  if (estado.tipo === 'por_kg') return `por_kg ${estado.corteId}`
  return estado.tipo
}

// Da mensagem ao produto, com o catálogo real. Achados na inspeção manual: os
// evals por etapa estavam em 100% e mesmo assim estes saíam errados.
describe('falsos amigos de ponta a ponta', () => {
  it.each([
    ['gelo', /^sem_preco$/],
    ['vela', /^sem_preco$/],
    ['caneta', /caneta/],
    ['gás', /^nao_encontrado$/],
    ['batata doce', /^sem_preco$/],
    ['carne moída', /^por_kg boi-carne-moida$/],
    ['fralda geriátrica', /^sem_preco$/],
    ['coca 2l', /^(?!.*(zero|sem-acucar)).*coca-cola/],
    ['guaraná 2l', /^(?!.*(zero|sem-acucar)).*guarana/],
    ['coca zero 2l', /(zero|sem-acucar).*coca|coca.*(zero|sem-acucar)/],
    ['heineken zero', /heineken.*zero/],
    ['barra de cereal', /barra/],
    ['sachê whiskas', /whiskas/],
    ['cartela de ovos', /ovos/],
    ['café em grãos', /^sem_preco$/],
    ['lete', /leite-integral/],
    ['piza', /pizza/],
    ['abacaxi', /^sem_preco$/],
    ['abacaxi em calda', /abacaxi-em-calda/],
    ['ervilha em lata', /^(?!.*milho).*ervilha/],
    ['miojo', /lamen/],
    ['fio dental', /^fio-dental/],
    ['guardanapo', /^guardanapo/],
    ['lâmina de barbear', /aparelho.*barbear/],
  ])('%s', (frase, esperado) => {
    // O portão deixa o que não existe fora das linhas; aqui ele conta como desfecho.
    const { estado, itensNaoEncontrados } = conversar(frase)
    const desfechos = [...estado.linhas.map(resumo), ...itensNaoEncontrados.map(() => 'nao_encontrado')]
    expect(desfechos.join(' | ')).toMatch(esperado)
  })
})

describe('negação na conversa', () => {
  it('avisa o que ficou de fora em vez de ignorar', () => {
    const resposta = conversar('arroz e feijão, não quero café')
    expect(termosDe(resposta.estado)).toEqual(['arroz', 'feijao'])
    expect(resposta.texto).toContain('Deixei de fora: cafe')
  })

  it('tira da lista o que já estava nela', () => {
    const comCafe = conversar('café 500g, leite')
    const resposta = conversar('arroz 5kg, não quero mais café', comCafe.estado, 'm2')
    expect(termosDe(resposta.estado)).toEqual(['leite', 'arroz'])
  })

  it('nega os dois lados do "e" e do "nem"', () => {
    const comItens = conversar('arroz, feijão, leite')
    for (const frase of ['não quero arroz e feijão', 'não quero arroz nem feijão']) {
      expect(termosDe(conversar(frase, comItens.estado, 'm2').estado)).toEqual(['leite'])
    }
  })
})

describe('comandos sobre a lista', () => {
  it('tira todos os itens citados', () => {
    const comItens = conversar('arroz, feijão, leite, sal')
    const resposta = conversar('tira o arroz, o feijão e o leite', comItens.estado, 'm2')
    expect(termosDe(resposta.estado)).toEqual(['sal'])
  })

  it('sem artigo, não come a primeira letra do item', () => {
    const comArroz = conversar('arroz 5kg, leite')
    expect(termosDe(conversar('tira arroz', comArroz.estado, 'm2').estado)).toEqual(['leite'])
    const mudou = conversar('muda arroz para 2', comArroz.estado, 'm2')
    expect(mudou.estado.linhas[0].pedido.quantidadeCompra).toBe(2)
  })
})

describe('decisões do produto', () => {
  it('a lista nasce sem preço', () => {
    expect(conversar('coca 2l, linguiça toscana, 5 kg de arroz').texto).not.toContain('R$')
  })

  it('kit em prosa não vira lista inventada', () => {
    expect(linhasDe('coisas pra um churrasco pra 10 pessoas')).toHaveLength(0)
  })

  // Decisão do Sérgio (01/01/2027) substitui a anterior, que este teste fixava:
  // genérico não é chute (caía em fígado de frango). Toda forma de pedir frango
  // sem dizer o corte vira a pergunta curta, sem linha nova, com a quantidade
  // guardada na pendência. O fluxo completo está em generico-carne.test.ts.
  it('frango genérico vira pergunta, sem chute, em qualquer forma de pedir', () => {
    const estados = ['frango', 'frgo', '1kg de frango', '2 frangos', 'frango 1kg'].map((frase) => {
      const { estado, texto } = conversar(frase)
      const pendente = estado.contexto?.genericoPendente
      return `${frase}: ${estado.linhas.length} linhas, pergunta=${texto.startsWith('Frango como:')}, pendente=${pendente ? `x${pendente.quantidadeCompra}${pendente.unidadeCompra}` : 'nenhuma'}`
    })
    expect(estados).toEqual([
      'frango: 0 linhas, pergunta=true, pendente=x1un',
      'frgo: 0 linhas, pergunta=true, pendente=x1un',
      '1kg de frango: 0 linhas, pergunta=true, pendente=x1kg',
      '2 frangos: 0 linhas, pergunta=true, pendente=x2un',
      'frango 1kg: 0 linhas, pergunta=true, pendente=x1kg',
    ])
  })
})
