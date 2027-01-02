import { describe, expect, it } from 'vitest'
import { menorPrecoPorCombustivel, precosAtuais, type Posto } from '../postos'
import { baseMaviNoServidor } from './base-servidor'
import { textoDosCombustiveis } from './combustivel'
import { combustiveisDaMensagem } from './combustivel-na-mensagem'
import { estadoVazio, type EstadoMavi, type PedidoConversa } from './contratos'
import { processarConversa } from './conversa'
import { criarRastro } from './rastro-conversa'
import { brl, dataCurta } from './textos-conversa'

const agora = new Date('2027-01-01T12:00:00.000Z')
const base = baseMaviNoServidor()

function conversar(mensagem: string, estado: EstadoMavi = estadoVazio(agora)) {
  const pedido: PedidoConversa = { versao: 1, idMensagem: 'm1', acao: 'mensagem', mensagem, estado }
  const rastro = criarRastro()
  return { ...processarConversa(base, pedido, { agora, rastro }), rastro }
}

const posto = (parcial: Partial<Posto>): Posto => ({
  nome: 'AUTO POSTO MODELO LTDA',
  bandeira: 'BRANCA',
  endereco: 'AVENIDA BRASIL, 100',
  bairro: 'CENTRO',
  combustivel: 'GASOLINA COMUM',
  preco: 6.19,
  dataColeta: '2026-12-01',
  ...parcial,
})

// O espaço do "R$ 6,19" do toLocaleString é o não separável.
const semEspacoEspecial = (texto: string) => texto.replace(/\u00a0/g, ' ')

describe('combustíveis citados na mensagem', () => {
  it.each([
    ['gasolina', ['GASOLINA COMUM']],
    ['quanto está a gasolina aditivada?', ['GASOLINA ADITIVADA']],
    ['preço do etanol', ['ETANOL']],
    ['álcool ou gasolina?', ['GASOLINA COMUM', 'ETANOL']],
    ['diesel s10', ['DIESEL S10']],
    ['diesel', ['DIESEL COMUM', 'DIESEL S10']],
    ['quanto custa o gás de cozinha?', ['GLP']],
    ['qual o posto mais barato?', ['GASOLINA COMUM', 'ETANOL', 'DIESEL S10']],
    ['onde abastecer o carro?', ['GASOLINA COMUM', 'ETANOL', 'DIESEL S10']],
    ['preço do combustível', ['GASOLINA COMUM', 'ETANOL', 'DIESEL S10']],
  ])('%s', (mensagem, esperados) => {
    expect(combustiveisDaMensagem(mensagem)).toEqual(esperados)
  })

  it.each([
    'álcool',
    'gás',
    'água com gás',
    'tira a gasolina',
    'posto',
    'arroz',
    'quero abastecer a despensa',
    'botijão de água',
  ])('"%s" não é pergunta de combustível', (mensagem) => {
    expect(combustiveisDaMensagem(mensagem)).toEqual([])
  })
})

describe('texto do menor preço', () => {
  it('cita todos os postos empatados, com fonte e data', () => {
    const texto = semEspacoEspecial(
      textoDosCombustiveis(
        [posto({}), posto({ nome: 'POSTO B LTDA', endereco: 'RUA B, 2' }), posto({ nome: 'POSTO C', preco: 7 })],
        ['GASOLINA COMUM'],
      ),
    )
    expect(texto).toContain('R$ 6,19 por litro')
    expect(texto).toContain('empate entre 2 postos')
    expect(texto).toContain('Auto Posto Modelo')
    expect(texto).toContain('Posto B')
    expect(texto).not.toContain('Posto C')
    expect(texto).toContain('ANP')
    expect(texto).toContain('01/12/2026')
  })

  it('empate com coletas de dias diferentes mostra a data de cada posto', () => {
    const texto = textoDosCombustiveis(
      [posto({}), posto({ nome: 'POSTO B', dataColeta: '2026-12-10' })],
      ['GASOLINA COMUM'],
    )
    expect(texto).toMatch(/Modelo[^;]*01\/12\/2026/)
    expect(texto).toMatch(/Posto B[^;]*10\/12\/2026/)
  })

  it('preço antigo do mesmo posto não conta como empate', () => {
    const texto = textoDosCombustiveis(
      [posto({ preco: 5, dataColeta: '2026-11-01' }), posto({ preco: 6.5 }), posto({ nome: 'POSTO B' })],
      ['GASOLINA COMUM'],
    )
    expect(texto).toContain('6,19')
    expect(texto).not.toContain('empate')
  })

  it('sem dado, diz que não tem em vez de inventar', () => {
    const texto = textoDosCombustiveis([posto({})], ['GNV'])
    expect(texto).toMatch(/não tenho preço de GNV/i)
    expect(texto).not.toContain('R$')
  })
})

describe('combustível na conversa, com a base real', () => {
  const [menor] = menorPrecoPorCombustivel(base.postos).filter((m) => m.combustivel === 'GASOLINA COMUM')
  const empatados = precosAtuais(base.postos).filter(
    (p) => p.combustivel === 'GASOLINA COMUM' && p.preco === menor.preco,
  )

  it.each([
    'gasolina',
    'quanto está a gasolina?',
    'onde tem gasolina mais barata?',
    'preço da gasolina hoje',
    'vocês têm gasolina?',
    'oi Mavi, quanto tá a gasolina?',
    'coloca gasolina na lista',
  ])('"%s" responde preço, postos, fonte e data, com a lista intocada', (mensagem) => {
    const comArroz = conversar('arroz').estado
    const resposta = conversar(mensagem, comArroz)
    expect(resposta.texto).toContain(brl(Math.round(menor.preco * 100)))
    expect(resposta.texto).toContain('ANP')
    for (const { dataColeta } of empatados) expect(resposta.texto).toContain(dataCurta(dataColeta))
    if (empatados.length > 1) expect(resposta.texto).toContain(`empate entre ${empatados.length} postos`)
    expect(resposta.texto).not.toMatch(/\bhoje\b/i)
    expect(resposta.estado.linhas).toEqual(comArroz.linhas)
    expect(resposta.itensNaoEncontrados).toEqual([])
    expect(resposta.rastro.interpretacao).toMatchObject({ acao: 'combustivel', intencao: 'pergunta' })
  })

  it('no meio da lista, o produto entra e o combustível é respondido à parte', () => {
    const resposta = conversar('arroz e gasolina')
    expect(resposta.estado.linhas.map(({ pedido }) => pedido.termo)).toEqual(['arroz'])
    expect(resposta.itensNaoEncontrados).toEqual([])
    expect(resposta.texto).toContain('ANP')
  })

  it('álcool de limpeza continua sendo produto', () => {
    expect(conversar('álcool').estado.linhas).toHaveLength(1)
  })
})
