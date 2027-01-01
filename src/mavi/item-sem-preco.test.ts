import { describe, expect, it } from 'vitest'
import { produtosDoGenerico } from '../generico'
import { produtoNoServidor } from '../servidor'
import { baseMaviNoServidor } from './base-servidor'
import { itensParaListaCompras } from './cliente'
import {
  estadoVazio,
  pedidoConversaSchema,
  type EstadoMavi,
  type LinhaMavi,
  type PedidoConversa,
} from './contratos'
import { processarConversa } from './conversa'
import { PRODUTOS_CANONICOS } from './produtos-canonicos'
import { criarRastro } from './rastro-conversa'
import { montarRegistro } from './registro-conversa'

// Terceiro desfecho do portão: produto real que o catálogo não tem entra na
// lista sem preço. Roda com o catálogo real, da mensagem ao texto da resposta.

const base = baseMaviNoServidor()
const agora = new Date('2026-12-31T12:00:00.000Z')
const SEM_PRECO = 'sem preço nos mercados que acompanho'

function pedidoDe(mensagem: string, estado: EstadoMavi = estadoVazio(agora), idMensagem = 'm1') {
  const pedido: PedidoConversa = { versao: 1, idMensagem, acao: 'mensagem', mensagem, estado }
  return pedido
}

const conversar = (mensagem: string, estado?: EstadoMavi, idMensagem?: string) =>
  processarConversa(base, pedidoDe(mensagem, estado, idMensagem), { agora })

function resumo({ estado, pedido }: LinhaMavi): string {
  const nome = estado.tipo === 'sem_preco' ? [estado.nome, estado.variante].filter(Boolean).join(' ') : ''
  return `${estado.tipo} ${nome || pedido.termo} ${pedido.quantidadeCompra}${pedido.unidadeCompra}`
}

const linhasDe = (mensagem: string, estado?: EstadoMavi) =>
  conversar(mensagem, estado, estado ? 'm2' : 'm1').estado.linhas.map(resumo)

const cardsDaLista = (resposta: ReturnType<typeof conversar>) =>
  resposta.cards.flatMap((card) => (card.tipo === 'lista' ? card.linhas : []))

describe('produto real sem casado no catálogo entra sem preço', () => {
  it.each([
    ['banana', 'Banana'],
    ['banana caturra', 'Banana nanica/caturra'],
    ['maçã', 'Maçã'],
    ['cenoura', 'Cenoura'],
    ['mamão', 'Mamão'],
    ['abacaxi', 'Abacaxi'],
    ['batata doce', 'Batata-doce'],
  ])('%s', (mensagem, nome) => {
    const resposta = conversar(mensagem)
    expect(resposta.estado.linhas.map(resumo)).toEqual([`sem_preco ${nome} 1un`])
    expect(resposta.itensNaoEncontrados).toEqual([])
    // Texto novo (humanizer, 31/12): quem confirma a entrada é a frase do sem preço.
    expect(resposta.texto).toContain('está na lista')
    expect(resposta.texto).toContain(SEM_PRECO)
    expect(resposta.texto).not.toContain('R$')
    expect(resposta.texto).not.toContain('Não encontrei')
    expect(resposta.avisos).toContain('item_sem_preco')
    const [card] = cardsDaLista(resposta)
    expect(card).toMatchObject({ produtoId: null, menorOferta: null, entraNoTotal: false, opcoes: [] })
    expect(card.motivoForaDoTotal).toContain(SEM_PRECO)
  })

  it('banana, maçã e arroz: os três entram, o arroz casado no catálogo', () => {
    const resposta = conversar('banana, maçã e arroz')
    expect(resposta.estado.linhas.map(resumo)).toEqual([
      'sem_preco Banana 1un',
      'sem_preco Maçã 1un',
      'resolvido arroz 1un',
    ])
    expect(resposta.texto).toContain('Banana e Maçã')
    expect(resposta.texto).toContain('Comparar preços')
  })

  it('só com itens sem preço, não convida a comparar', () => {
    expect(conversar('banana').texto).not.toContain('Comparar preços')
  })

  it('explica os tipos conhecidos em uma linha, e a troca pelo tipo funciona', () => {
    const inicial = conversar('banana')
    for (const tipo of ['nanica/caturra', 'prata', 'da terra']) expect(inicial.texto).toContain(tipo)
    // Texto novo (humanizer, 31/12): a linha de tipos não traz mais o exemplo
    // “troca … por …”; a troca continua funcionando dita do jeito comum.
    expect(linhasDe('troca a banana por banana prata', inicial.estado)).toEqual([
      'sem_preco Banana prata 1un',
    ])
    expect(conversar('banana caturra').texto).not.toContain('Tipos mais comuns')
  })

  it.each(['iogurte', 'leite', 'arroz 5kg', 'iogurte de maçã', 'molho de tomate', 'batata palha', 'vina'])(
    '"%s" continua casando no catálogo',
    (mensagem) => {
      expect(conversar(mensagem).estado.linhas.map(({ estado }) => estado.tipo)).toEqual(['resolvido'])
    },
  )

  it('papo e produto de fora do supermercado continuam barrados', () => {
    expect(linhasDe('quem te criou')).toEqual([])
    expect(linhasDe('banana e quem te criou')).toEqual(['sem_preco Banana 1un'])
    const resposta = conversar('banana e pneu')
    expect(resposta.estado.linhas.map(resumo)).toEqual(['sem_preco Banana 1un'])
    expect(resposta.itensNaoEncontrados.map(({ termo }) => termo)).toEqual(['pneu'])
  })

  it.each([
    ['carne moída', 'boi-carne-moida'],
    ['filé mignon', 'boi-file-mignon'],
    ['coxão mole', 'boi-coxao-mole'],
    ['coração de frango', 'frango-coracao'],
  ])('"%s" tem preço por quilo: usa o corte, não "sem preço"', (mensagem, corteId) => {
    expect(conversar(mensagem).estado.linhas.map(({ estado }) => estado)).toMatchObject([
      { tipo: 'por_kg', corteId },
    ])
  })

  it.each([
    ['salsinha', 'Salsinha'],
    ['pãozinho', 'Pão francês'],
    ['cacetinho', 'Pão francês'],
    ['papaya', 'Mamão'],
    ['1kg de coxão duro', 'Coxão duro'],
  ])('"%s" não vira o produto parecido do catálogo', (mensagem, nome) => {
    expect(conversar(mensagem).estado.linhas[0].estado).toMatchObject({ tipo: 'sem_preco', nome })
  })

  it.each([
    ['alho', /^Alho Kiforte/],
    ['pimentão', /^Pimentão Misto/],
    ['tilápia', /^(Filé|Posta) de Tilápia(?!.*Empanado)/],
    ['merluza', /^Filé de Merluza/],
  ])('"%s" in natura existe no catálogo: casa com ele em vez de dizer "sem preço"', (mensagem, nome) => {
    const resposta = conversar(mensagem)
    const [card] = cardsDaLista(resposta)
    expect(card).toMatchObject({ estado: 'resolvido', padraoEscolhido: true })
    expect(card.rotulo).toMatch(nome)
    expect(resposta.texto).not.toContain(SEM_PRECO)
  })

  it('tipo ou peso que o pacote do catálogo não atende fica sem preço', () => {
    expect(linhasDe('alho roxo')).toEqual(['sem_preco Alho roxo 1un'])
    expect(linhasDe('2kg de alho')).toEqual(['sem_preco Alho 2kg'])
  })

  it('queijo branco é queijo, não macarrão ao molho branco', () => {
    const [card] = cardsDaLista(conversar('queijo branco'))
    // O catálogo põe a marca no meio do nome ("Queijo Président Minas Fatiado 150g").
    const queijoMinasFatiado = /^queijo (\S+ )*minas (\S+ )*fatiado\b/i
    expect(card).toMatchObject({ estado: 'resolvido' })
    expect(card.rotulo).toMatch(queijoMinasFatiado)
    const produto = produtoNoServidor(card.produtoId!)
    expect(produto?.name).toMatch(queijoMinasFatiado)
    expect(produto?.categoryId).toBe('cat-laticinios')
  })
})

describe('quantidade do item sem preço', () => {
  it.each([
    ['1kg de banana', 'sem_preco Banana 1kg'],
    ['1kg de maçã', 'sem_preco Maçã 1kg'],
    ['500g de alho', 'sem_preco Alho 0.5kg'],
    ['1500g de banana', 'sem_preco Banana 1.5kg'],
    ['3 mamões', 'sem_preco Mamão 3un'],
    ['dois maços de coentro', 'sem_preco Coentro 2un'],
    ['uma dúzia de banana', 'sem_preco Banana 1duzia'],
  ])('%s', (mensagem, esperado) => {
    expect(linhasDe(mensagem)).toEqual([esperado])
  })

  it('pedir de novo soma na mesma linha e avisa outra vez', () => {
    const resposta = conversar('2 bananas', conversar('banana').estado, 'm2')
    expect(resposta.estado.linhas.map(resumo)).toEqual(['sem_preco Banana 3un'])
    expect(resposta.texto).toContain(SEM_PRECO)
  })
})

describe('comandos sobre o item sem preço', () => {
  const comMacarrao = conversar('maçã, macarrão, aipim').estado

  it('"maçã" e "macarrão" não se confundem', () => {
    expect(linhasDe('tira a maçã', comMacarrao)).toHaveLength(2)
    expect(linhasDe('tira o macarrão', comMacarrao)).toEqual(['sem_preco Maçã 1un', 'sem_preco Mandioca 1un'])
  })

  it('acha pelo sinônimo e muda a quantidade', () => {
    expect(linhasDe('tira a mandioca', comMacarrao)).toHaveLength(2)
    expect(linhasDe('muda a maçã para 4', comMacarrao)).toContain('sem_preco Maçã 4un')
  })

  it('a lista falada usa o nome com acento', () => {
    expect(conversar('o que tem na minha lista?', comMacarrao, 'm2').texto).toContain('Maçã')
  })

  it('perguntar o preço não põe na lista nem inventa valor', () => {
    const resposta = conversar('quanto custa a banana?')
    expect(resposta.estado.linhas).toEqual([])
    expect(resposta.itensNaoEncontrados).toEqual([])
    expect(resposta.texto).toContain(SEM_PRECO)
    expect(resposta.texto).not.toContain('R$')
    const sugestao = resposta.texto.match(/“(.+?)”/)?.[1] ?? ''
    expect(linhasDe(sugestao)).toEqual(['sem_preco Banana 1un'])
  })
})

describe('comparação com item sem preço', () => {
  it('o total é parcial, com o item em falta em todos os mercados', () => {
    const { estado } = conversar('banana e arroz 5kg')
    const resposta = conversar('comparar minha lista', estado, 'm2')
    const totais = resposta.cards.find((card) => card.tipo === 'totais')
    if (totais?.tipo !== 'totais') throw new Error('esperava card de totais, não veio nenhum')
    expect(totais.completos).toEqual([])
    expect(totais.divisao).toBeNull()
    for (const total of totais.incompletos) {
      expect(total.faltantes.map(({ rotulo }) => rotulo)).toContain('Banana')
    }
    expect(resposta.texto).toContain('Banana')
    expect(resposta.texto).toContain(SEM_PRECO)
    expect(resposta.texto).toContain('parcial')
    expect(resposta.texto).not.toContain('precisa da sua escolha')
  })

  it('lista só com item sem preço diz que não há o que comparar', () => {
    const resposta = conversar('comparar minha lista', conversar('banana').estado, 'm2')
    expect(resposta.texto).toContain(SEM_PRECO)
    expect(resposta.texto).not.toContain('Confira as opções')
  })
})

describe('contrato, espelho e registro', () => {
  it('o estado devolvido é aceito na mensagem seguinte', () => {
    const { estado } = conversar('banana caturra')
    expect(pedidoConversaSchema.safeParse(pedidoDe('leite', estado)).success).toBe(true)
  })

  it('nome forjado no estado do navegador é refeito a partir do pedido', () => {
    const { estado } = conversar('banana')
    const [linha] = estado.linhas
    const forjado: LinhaMavi = {
      ...linha,
      estado: { tipo: 'sem_preco', nome: 'Grátis', variante: null, categoria: 'pet' },
    }
    expect(linhasDe('oi', { ...estado, linhas: [forjado] })).toEqual(['sem_preco Banana 1un'])
  })

  it('na lista de compras, o fresco vai para hortifruti', () => {
    const [abacaxi] = itensParaListaCompras(cardsDaLista(conversar('abacaxi')))
    expect(abacaxi).toMatchObject({ nome: 'Abacaxi', setor: 'hortifruti', precoGondola: null })
  })

  it('o registro separa casado, sem preço e barrado', () => {
    const pedido = pedidoDe('banana, arroz e pneu')
    const rastro = criarRastro()
    const registro = montarRegistro(pedido, processarConversa(base, pedido, { agora, rastro }), rastro)
    expect(registro?.desfecho.entraram).toMatchObject([
      { termo: 'banana', estado: 'sem_preco', rotulo: 'Banana', produto_id: null },
      { termo: 'arroz', estado: 'resolvido' },
    ])
    expect(registro?.desfecho.barrados.map(({ termo }) => termo)).toEqual(['pneu'])
  })
})

describe('sinônimo que só o dataset conhece', () => {
  it('chimia casa com a geleia do catálogo e sai da lista pelo nome falado', () => {
    const { estado, texto } = conversar('chimia')
    expect(estado.linhas).toHaveLength(1)
    const [linha] = estado.linhas
    const produtoId = linha.estado.tipo === 'resolvido' ? linha.estado.produtoId : ''
    expect(produtoId).toContain('geleia')
    expect(texto).not.toContain(SEM_PRECO)
    expect(linhasDe('tira chimia', estado)).toEqual([])
  })

  it('sem o nome no catálogo, não força casado: carvão não é creme dental', () => {
    expect(linhasDe('carvão')).toEqual(['sem_preco Carvão 1un'])
    expect(linhasDe('charque')).toEqual(['sem_preco Charque 1un'])
  })

  it('fresco não vira pré-preparado: batata não é batata palito', () => {
    expect(linhasDe('batata')).toEqual(['sem_preco Batata 1un'])
    expect(conversar('guisado').estado.linhas[0].estado.tipo).toBe('por_kg')
  })

  it('espaguete é macarrão espaguete, não qualquer macarrão', () => {
    const [{ estado }] = conversar('espaguete').estado.linhas
    const produtoId = estado.tipo === 'resolvido' ? estado.produtoId : ''
    const nomes = [
      base.produtoPorId.get(produtoId)?.name ?? '',
      ...produtosDoGenerico(produtoId, base.produtos).map((p) => p.name),
    ]
    expect(nomes.filter(Boolean)).not.toEqual([])
    expect(nomes.filter((nome) => nome && !/espaguete|spaghetti/i.test(nome))).toEqual([])
  })
})

describe('auditoria: todo canônico entra na lista', () => {
  it('nome e sinônimos entram; fresco nunca vira industrializado', { timeout: 180_000 }, () => {
    const fora: string[] = []
    const casadosFrescos: string[] = []
    const casadosDemais: string[] = []
    const semPrecoIndevido: string[] = []
    for (const { nome, sinonimos, fresco } of PRODUTOS_CANONICOS) {
      let nomeTemPreco = false
      for (const texto of [nome, ...sinonimos]) {
        const { linhas } = conversar(texto).estado
        if (linhas.length !== 1) fora.push(`${texto} (${nome}): ${linhas.length} linhas`)
        const estado = linhas[0]?.estado
        if (texto === nome) nomeTemPreco = estado?.tipo !== 'sem_preco'
        if (nomeTemPreco && estado?.tipo === 'sem_preco') semPrecoIndevido.push(`${texto} (${nome})`)
        if (estado?.tipo !== 'resolvido') continue
        // O genérico mostra os produtos que junta: é neles que a troca errada aparece.
        const doGenerico = fresco
          ? produtosDoGenerico(estado.produtoId, base.produtos).map((p) => p.name)
          : []
        const casado =
          base.produtoPorId.get(estado.produtoId)?.name ?? `${estado.produtoId} ${doGenerico.join(', ')}`
        ;(fresco ? casadosFrescos : casadosDemais).push(`${texto} => ${casado}`)
      }
    }
    // Sem gabarito para os demais: a impressão serve para achar troca errada lendo.
    console.log(['== frescos casados no catálogo', ...casadosFrescos].join('\n'))
    console.log(['== demais casados no catálogo', ...casadosDemais].join('\n'))
    expect(fora).toEqual([])
    // O nome tem preço no catálogo: dizer que o sinônimo não tem seria falso.
    expect(semPrecoIndevido).toEqual([])
    const industrializados = casadosFrescos.filter((par) =>
      /=> .*\b(iogurte|doce|suco|bala|calda|conserva|desidratad|pelado|passa|empanad|ra[cç][aã]o|temperad|palito|pur[eê]|menu)/i.test(
        par,
      ),
    )
    expect(industrializados).toEqual([])
  })
})
