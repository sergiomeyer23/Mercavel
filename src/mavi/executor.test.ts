import { describe, expect, it } from 'vitest'
import { contextoDoEstado } from './contexto'
import {
  estadoVazio,
  pedidoConversaSchema,
  type EstadoMavi,
  type PedidoConversa,
  type RespostaConversa,
} from './contratos'
import { processarConversa } from './conversa'
import { executarPlano } from './executor'
import { criarBaseFixture } from './fixtures'
import type { PlanoDeAcoes } from './plano-acoes'

const base = criarBaseFixture()
const agora = new Date('2026-12-30T12:00:00.000Z')
let contador = 0

function enviar(estado: EstadoMavi, parcial: Partial<PedidoConversa>): RespostaConversa {
  const pedido: PedidoConversa = {
    versao: 1,
    idMensagem: `m-${++contador}`,
    acao: 'mensagem',
    mensagem: null,
    estado,
    ...parcial,
  }
  // Todo estado que sai precisa voltar: o que o schema recusa trava a conversa.
  expect(pedidoConversaSchema.safeParse(JSON.parse(JSON.stringify(pedido))).success).toBe(true)
  return processarConversa(base, pedido, { agora })
}

function conversar(...mensagens: string[]): RespostaConversa {
  let resposta: RespostaConversa | null = null
  for (const mensagem of mensagens) {
    resposta = enviar(resposta?.estado ?? estadoVazio(agora), { mensagem })
  }
  if (!resposta) throw new Error('esperava ao menos uma mensagem, recebeu nenhuma')
  return resposta
}

const termos = ({ estado }: { estado: EstadoMavi }) => estado.linhas.map((l) => l.pedido.termo)
const executar = (estado: EstadoMavi, plano: PlanoDeAcoes) =>
  executarPlano(base, estado, plano, { agora, idMensagem: 'plano', mensagem: 'plano' })

describe('multi-ação', () => {
  it('tira, coloca e compara na mesma mensagem', () => {
    const resposta = conversar(
      'coloca 1 café e 1 arroz',
      'tira o café, coloca dois leites e vê onde fica mais barato',
    )
    expect(termos(resposta)).toEqual(['arroz', 'leites'])
    expect(resposta.estado.linhas[1].pedido.quantidadeCompra).toBe(2)
    expect(resposta.texto).toContain('Tirei café')
    expect(resposta.texto).toMatch(/R\$\s31,60 no Barato/)
  })

  it('uma mensagem é um passo só para desfazer', () => {
    const resposta = conversar('coloca 1 café e 1 arroz', 'tira o café e coloca dois leites', 'desfaz')
    expect(termos(resposta)).toEqual(['cafe', 'arroz'])
  })

  it('a ação que falha é relatada e as outras continuam', () => {
    const resposta = conversar('coloca 1 arroz', 'tira o café e coloca 1 leite')
    expect(termos(resposta)).toEqual(['arroz', 'leite'])
    expect(resposta.texto).toContain('Não achei cafe na sua lista')
  })

  it('duas adições no mesmo plano não repetem o id da linha', () => {
    const item = (termo: string) => ({
      termo,
      quantidadeCompra: 1,
      unidadeCompra: 'un' as const,
      marca: null,
      tamanhoEmbalagem: null,
      restricoes: [],
      confianca: 1,
    })
    const { estado } = executar(estadoVazio(agora), [
      { tipo: 'adicionar', itens: [item('leite')] },
      { tipo: 'adicionar', itens: [item('arroz')] },
    ])
    expect(new Set(estado.linhas.map((l) => l.pedido.linhaId)).size).toBe(2)
  })
})

describe('referência ambígua', () => {
  it.each<[string, PlanoDeAcoes]>([
    ['remover', [{ tipo: 'remover', referencia: { tipo: 'termo', termo: 'leite' } }]],
    ['trocar', [{ tipo: 'trocar', referencia: { tipo: 'termo', termo: 'leite' }, destino: 'cafe' }]],
    ['mudar', [{ tipo: 'mudar_quantidade', referencia: { tipo: 'termo', termo: 'leite' }, quantidade: 3 }]],
  ])('%s pergunta e não mexe', (_acao, plano) => {
    const { estado } = conversar('leite integral, leite desnatado')
    const resultado = executar(estado, plano)
    expect(resultado.estado.linhas).toEqual(estado.linhas)
    expect(resultado.texto).toContain('Qual')
  })
})

describe('trocar e mudar quantidade', () => {
  it('a troca diz o nome do item novo, pelo plano e pelo fluxo antigo', () => {
    const { estado } = conversar('coloca 1 leite integral')
    const peloPlano = executar(estado, [
      { tipo: 'trocar', referencia: { tipo: 'ultimo' }, destino: 'desnatado' },
    ])
    for (const { texto } of [peloPlano, enviar(estado, { mensagem: 'troca o leite por desnatado' })]) {
      expect(texto).toMatch(/Troquei: agora é Leite desnatado/i)
    }
  })

  it('mais barato e outra marca escolhem pelo catálogo', () => {
    const { estado } = conversar('coloca 1 arroz tio joão')
    const trocar = (preferencia: 'mais_barato' | 'outra_marca') =>
      executar(estado, [
        { tipo: 'trocar', referencia: { tipo: 'ultimo' }, destino: 'arroz', preferencia },
      ])
    expect(trocar('mais_barato').estado.linhas[0].estado).toMatchObject({ produtoId: 'tipo~arroz-branco~5000g' })
    expect(trocar('outra_marca').texto).toContain('Camil')
  })

  it('delta soma; zerar tira o item', () => {
    const { estado } = conversar('coloca 2 leites')
    const mudar = (delta: number) =>
      executar(estado, [{ tipo: 'mudar_quantidade', referencia: { tipo: 'ultimo' }, delta }])
    expect(mudar(2).estado.linhas[0].pedido.quantidadeCompra).toBe(4)
    expect(mudar(-2).estado.linhas).toHaveLength(0)
  })
})

describe('desfazer', () => {
  it('desfaz o que foi feito por clique', () => {
    const { estado } = conversar('coloca 1 leite e 1 arroz')
    const { linhaId } = estado.linhas[0].pedido
    const clicou = enviar(estado, { acao: 'editar_lista', operacao: { tipo: 'remover', linhaId } })
    expect(termos(clicou)).toEqual(['arroz'])
    expect(termos(enviar(clicou.estado, { mensagem: 'desfaz' }))).toEqual(['leite', 'arroz'])
  })

  it('soma na linha que já existia também volta', () => {
    const resposta = conversar('coloca 1 leite', 'coloca 2 leites', 'desfaz')
    expect(resposta.estado.linhas[0].pedido.quantidadeCompra).toBe(1)
  })

  it('papo não vira passo; sem passo, diz que não há', () => {
    expect(termos(conversar('coloca 1 leite', 'obrigado', 'desfaz'))).toEqual([])
    expect(conversar('desfaz').texto).toContain('Não tem nenhuma alteração para desfazer')
  })
})

describe('ocasião', () => {
  it('pergunta, propõe e só adiciona com a confirmação', () => {
    const pergunta = conversar('quero fazer um churrasco pra 5 pessoas')
    expect(pergunta.texto).toMatch(/econômica.*caprichar/)
    expect(pergunta.estado.linhas).toHaveLength(0)

    const proposta = enviar(pergunta.estado, { mensagem: 'econômica' })
    expect(proposta.estado.linhas).toHaveLength(0)
    expect(proposta.texto).toContain('5 pessoas')
    expect(proposta.texto).toMatch(/quer que eu monte/i)

    const montada = enviar(proposta.estado, { mensagem: 'pode montar' })
    expect(montada.estado.linhas.length).toBeGreaterThan(2)
    expect(contextoDoEstado(montada.estado)).toMatchObject({ ocasiaoPendente: null, propostaPendente: null })
    // Um "sim" solto depois não monta de novo.
    expect(enviar(montada.estado, { mensagem: 'sim' }).estado.linhas).toEqual(montada.estado.linhas)
  })

  it('a proposta avisa o que não tem preço e dá mercado e data ao total', () => {
    const { texto } = conversar('café da manhã pra 4 pessoas', 'pode ser simples')
    expect(texto).toMatch(/R\$/)
    expect(texto).toMatch(/coleta mais antiga de \d{2}\/\d{2}\/\d{4}/)
    expect(texto).toMatch(/sem preço/i)
  })

  it('recusa limpa a pendência', () => {
    const { estado } = conversar('café da manhã pra 4 pessoas', 'simples', 'não')
    expect(contextoDoEstado(estado).propostaPendente).toBeNull()
    expect(estado.linhas).toHaveLength(0)
  })
})

describe('orçamento', () => {
  it('monta no teto e diz o que ficou fora e por quê', () => {
    const { estado, texto } = conversar('tenho 30 reais: arroz 5kg, feijão, café e banana')
    expect(termos({ estado })).toEqual(['arroz', 'feijao'])
    expect(texto).toMatch(/R\$\s27,00/)
    expect(texto).toMatch(/R\$\s30,00/)
    expect(texto).toMatch(/de fora: cafe \(não cabe[^)]*\) e banana \(sem preço na base\)/)
    expect(contextoDoEstado(estado).orcamentoCentavos).toBe(3000)
  })
})

describe('total por mercado', () => {
  it('mercado fora da base: diz que não acompanha, sem inventar', () => {
    const { texto } = conversar('coloca 1 arroz de 5kg', 'e no Festval?')
    expect(texto).toContain('Não acompanho Festval')
    expect(texto).toContain('Completo, Barato e Parcial')
    expect(texto).toMatch(/R\$\s20,00 no Parcial/)
    expect(texto.match(/R\$/g)).toHaveLength(1)
  })

  it('mercado da base: completo, ou parcial com o que falta', () => {
    const lista = 'coloca 1 arroz de 5kg e 1 leite'
    expect(conversar(lista, 'quanto fica no mercado barato?').texto).toMatch(/No Barato.*R\$\s26,80.*29\/12\/2026/)
    expect(conversar(lista, 'e no parcial?').texto).toMatch(/R\$\s20,00.*parcial.*falta.*leite/i)
  })

  it('total com item pendente e sem preço avisa os dois', () => {
    const { texto } = conversar('fralda, arroz 5kg, banana', 'quanto vou gastar?')
    expect(texto).toContain('precisa da sua escolha')
    expect(texto).toContain('fica fora do total')
  })
})

describe('sinônimo canônico', () => {
  it('"aipim" acha a linha "mandioca", mas não leva a farinha', () => {
    expect(termos(conversar('coloca mandioca', 'tira o aipim'))).toEqual([])
    const { estado } = conversar('coloca mandioca')
    const farinha = {
      ...estado,
      linhas: estado.linhas.map((l) => ({
        pedido: { ...l.pedido, termo: 'farinha de mandioca', textoOriginal: 'farinha de mandioca' },
        estado: l.estado,
      })),
    }
    expect(enviar(farinha, { mensagem: 'tira o aipim' }).estado.linhas).toHaveLength(1)
  })
})
