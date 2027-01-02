import type { Page } from 'playwright/test'

// Cenário de referência do despacho da lista mobile (02/01/2027), com os setores REAIS do código.
// Os unitários estimados da tabela entram pela fonte interceptada (busca-indice.json), nunca pelo app.

export interface ItemDoCenario {
  id: string
  nome: string
  quantidade: number
  unidade?: string
  setor: string
  pego?: boolean
  precoGondola?: number | null
  modoPreco?: 'unitario' | 'total'
  precoAnterior?: number
  produtoId?: string
}

export const DOZE_ITENS: ItemDoCenario[] = [
  { id: 'arroz', nome: 'Arroz branco 5 kg', quantidade: 2, setor: 'mercearia' },
  { id: 'feijao', nome: 'Feijão carioca 1 kg', quantidade: 2, setor: 'mercearia' },
  { id: 'cafe', nome: 'Café em pó 500 g', quantidade: 2, setor: 'mercearia', precoGondola: 17.9 },
  { id: 'acucar', nome: 'Açúcar 1 kg', quantidade: 2, setor: 'mercearia' },
  { id: 'oleo', nome: 'Óleo de soja 900 ml', quantidade: 2, setor: 'mercearia' },
  { id: 'macarrao', nome: 'Macarrão 500 g', quantidade: 3, setor: 'mercearia' },
  { id: 'leite', nome: 'Leite integral 1 L', quantidade: 5, setor: 'frios', pego: true },
  { id: 'ovos', nome: 'Ovos 12 un', quantidade: 1, setor: 'frios' },
  { id: 'frango', nome: 'Peito de frango 1 kg', quantidade: 2, setor: 'acougue' },
  { id: 'banana', nome: 'Banana 1 kg', quantidade: 2, setor: 'hortifruti' },
  { id: 'tomate', nome: 'Tomate 500 g', quantidade: 1, setor: 'hortifruti' },
  { id: 'papel', nome: 'Papel higiênico 12 rolos', quantidade: 1, setor: 'higiene' },
]

type LinhaDoIndice = [string, string, string, string, number, number, number, number, number]

const CATEGORIAS = ['cat-mercearia', 'cat-laticinios', 'cat-carnes', 'cat-hortifruti', 'cat-higiene']
const MERCADOS = ['atacadao', 'muffato']

function linha(slug: string, nome: string, unidade: string, categoria: number, preco: number): LinhaDoIndice {
  return [`${slug}-teste`, nome, '', unidade, categoria, 2, preco, 0, preco + 1]
}

export const INDICE_DO_CENARIO = {
  v: 1,
  geradoEm: '2027-01-01T18:00:00.000Z',
  coletas: { atacadao: '2027-01-01T17:32:22.339Z', muffato: '2027-01-01T17:31:47.518Z' },
  mercados: MERCADOS,
  categorias: CATEGORIAS,
  clubesNomes: [],
  itens: [
    linha('arroz', 'Arroz Branco Tipo 1 5kg', '5 kg', 0, 24.9),
    linha('feijao', 'Feijão Carioca Tipo 1 1kg', '1 kg', 0, 8.95),
    linha('cafe', 'Café em Pó Tradicional 500g', '500 g', 0, 16.5),
    linha('acucar', 'Açúcar Cristal 1kg', '1 kg', 0, 4.79),
    linha('oleo', 'Óleo de Soja 900ml', '900 ml', 0, 6.99),
    linha('macarrao', 'Macarrão Espaguete 500g', '500 g', 0, 4.89),
    linha('leite', 'Leite Integral 1L', '1 l', 1, 5.59),
    linha('ovos', 'Ovos Brancos 12un', '12 un', 1, 13.9),
    linha('frango', 'Peito de Frango Congelado 1kg', '1 kg', 2, 22.9),
    linha('banana', 'Banana Prata 1kg', '1 kg', 3, 6.9),
    linha('tomate', 'Tomate Italiano 500g', '500 g', 3, 7.49),
    linha('papel', 'Papel Higiênico Folha Dupla 12un', '12 un', 4, 35.73),
  ],
  clubes: {},
}

export const CHAVE_LISTAS = 'mercavel:listas-genericas:v2'

function completar(item: ItemDoCenario) {
  return { unidade: 'un', pego: false, precoGondola: null, modoPreco: 'unitario', ...item }
}

export interface OpcoesDoCenario {
  itens?: ItemDoCenario[]
  nome?: string
  outras?: { id: string; nome: string; itens: ItemDoCenario[] }[]
  /** 'cenario' intercepta a fonte do preço estimado; 'falha' derruba; 'real' usa a do site. */
  fonte?: 'cenario' | 'falha' | 'real'
}

export async function semearLista(page: Page, opcoes: OpcoesDoCenario = {}): Promise<void> {
  const { itens = DOZE_ITENS, nome = 'Minha lista', outras = [], fonte = 'cenario' } = opcoes
  await page.emulateMedia({ reducedMotion: 'reduce' })
  if (fonte !== 'real') {
    await page.route('**/dados/busca-indice.json', (rota) =>
      fonte === 'falha' ? rota.abort() : rota.fulfill({ json: INDICE_DO_CENARIO }),
    )
  }
  const quando = '2027-01-01T12:00:00.000Z'
  const listas = [{ id: 'minha-lista', nome, itens }, ...outras].map((lista) => ({
    ...lista,
    criadaEm: quando,
    atualizadaEm: quando,
    itens: lista.itens.map(completar),
  }))
  // Semeia uma vez só: o recarregar do teste precisa achar o que o site gravou.
  await page.addInitScript(
    ([chave, texto]) => {
      if (localStorage.getItem('teste-semeado')) return
      localStorage.setItem('teste-semeado', 'sim')
      localStorage.setItem(chave, texto)
    },
    [CHAVE_LISTAS, JSON.stringify({ schemaVersion: 2, dados: { listaAtivaId: 'minha-lista', listas } })],
  )
}

interface LinhaSimulada {
  pedido: { linhaId: string; termo: string; quantidadeCompra: number; unidadeCompra: string }
  estado: { tipo: 'resolvido'; produtoId: string }
}

function novaLinhaDeDetergente(indice: number): LinhaSimulada {
  return {
    pedido: {
      linhaId: `detergente-${indice}`,
      termo: 'Detergente 500 ml',
      quantidadeCompra: 2,
      unidadeCompra: 'un',
    },
    estado: { tipo: 'resolvido', produtoId: 'detergente-teste' },
  }
}

/** Backend da Mavi simulado: toda mensagem acrescenta "Detergente 500 ml". */
export async function simularMavi(page: Page): Promise<void> {
  await page.route('**/api/mavi/conversa', async (rota) => {
    const pedido = rota.request().postDataJSON()
    const anteriores: LinhaSimulada[] = pedido.estado.linhas
    const ehMensagem = pedido.acao === 'mensagem'
    const linhas = ehMensagem ? [...anteriores, novaLinhaDeDetergente(anteriores.length)] : anteriores
    const linhasDoCard = linhas.map((linha) => ({
      linhaId: linha.pedido.linhaId,
      textoOriginal: linha.pedido.termo,
      rotulo: linha.pedido.termo,
      quantidadeCompra: linha.pedido.quantidadeCompra,
      unidadeCompra: 'un',
      categoria: 'limpeza',
      estado: 'resolvido',
      produtoId: linha.estado.produtoId,
      padraoEscolhido: false,
      opcoes: [],
      menorOferta: null,
      ofertasPorKg: [],
      entraNoTotal: true,
      motivoForaDoTotal: null,
    }))
    await rota.fulfill({
      json: {
        versao: 1,
        idMensagem: pedido.idMensagem,
        estado: { ...pedido.estado, revisao: pedido.estado.revisao + 1, linhas },
        itensNaoEncontrados: [],
        texto: ehMensagem ? 'Detergente entrou.' : '',
        cards: linhas.length > 0 ? [{ tipo: 'lista', linhas: linhasDoCard }] : [],
        modo: 'deterministico',
        expressao: 'lista-montada',
        versaoBase: 'teste',
        avisos: [],
      },
    })
  })
}

/** Gera N itens variados, para lista longa. */
export function itensEmQuantidade(total: number): ItemDoCenario[] {
  return Array.from({ length: total }, (_, indice) => {
    const base = DOZE_ITENS[indice % DOZE_ITENS.length]
    const volta = Math.floor(indice / DOZE_ITENS.length)
    return {
      ...base,
      id: `${base.id}-${volta}`,
      nome: volta === 0 ? base.nome : `Reserva ${volta} ${base.nome}`,
    }
  })
}
