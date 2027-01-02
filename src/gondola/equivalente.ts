// Pareamento leve e determinístico: item escrito à mão na lista -> produto da base de comparação.
// Usa a mesma busca e o mesmo item genérico ("o mais barato de cada mercado") da tela de comparação,
// para a estimativa da linha e a comparação da lista nunca falarem de produtos diferentes.

import { buscarNaLista, lerBusca, tamanhosDe } from '../busca-lista'
import type { GrupoDeTipo } from '../busca-lista'
import { idGenerico, lerGenerico, produtosDoGenerico, rotuloDoTamanho, tamanhoDe } from '../generico'
import type { Product } from '../types'
import { sugerirSetor } from './setores'
import type { ItemListaGenerica, SetorMercadoId, UnidadeItem } from './tipos'

export interface MenorOferta {
  preco: number
  mercadoId: string
  coletadoEm: string
}

export interface FonteDeProdutos {
  /** Só produtos com preço disponível. */
  produtos: Product[]
  menorOferta: (produtoId: string) => MenorOferta | null
  qtdMercados: (produtoId: string) => number
  /** Resolve id antigo ou apelido; sem isto, só vale id exato. */
  idAtual?: (produtoId: string) => string | undefined
}

export interface Equivalente {
  produtoId: string
  nome: string
  tamanho: string | null
}

export interface Sugestao {
  produtoId: string
  nome: string
}

export interface Pareador {
  achar: (item: Pick<ItemListaGenerica, 'nome' | 'unidade' | 'produtoId'>) => Equivalente | null
  menorOferta: (produtoId: string) => MenorOferta | null
  sugerir: (texto: string) => Sugestao[]
}

const PALAVRAS_VAZIAS = new Set(['de', 'da', 'do', 'em', 'e', 'com', 'para', 'tipo'])
const MAX_SUGESTOES = 5
const TAMANHOS_POR_TIPO = 2

/** Vendidos por embalagem: a quantidade da lista multiplica direto o preço da embalagem. */
const UNIDADES_DE_EMBALAGEM: ReadonlySet<UnidadeItem> = new Set<UnidadeItem>(['un', 'pct', 'gf'])
const TAMANHO_DA_MEDIDA: Partial<Record<UnidadeItem, string>> = { kg: '1000g', L: '1000ml' }

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

const semPlural = (palavra: string): string => palavra.replace(/(?<=\w{3})s$/, '')

/** "12 rolos" e "12 unidades" são o mesmo tamanho "12 un" que a base guarda. */
function prepararBusca(nome: string): { palavras: string[]; tamanho: string | null } {
  const { palavras, tamanho } = lerBusca(
    normalizar(nome)
      .replace(/-/g, ' ')
      .replace(/(\d+) ?(rolos|unidades|unidade)\b/, '$1 un'),
  )
  const uteis = palavras.map((p) => p.replace(/[^a-z0-9%]/g, '')).filter((p) => p && !PALAVRAS_VAZIAS.has(p))
  return { palavras: uteis, tamanho }
}

/**
 * A busca também devolve meras menções ("Molho de tomate" para "tomate"). Vale o grupo cujo tipo começa
 * pelo item pedido; senão, só os produtos dele cujo nome ou marca começa assim.
 */
function soOItem(grupo: GrupoDeTipo, palavras: string[], prefixo: boolean): GrupoDeTipo | null {
  const comeco = new RegExp(`^${semPlural(palavras[0])}${prefixo ? '' : 's?\\b'}`)
  if (comeco.test(normalizar(grupo.tipo.nome))) return grupo
  const produtos = grupo.produtos.filter(
    (p) => comeco.test(normalizar(p.name)) || comeco.test(normalizar(p.brand)),
  )
  return produtos.length > 0 ? { tipo: grupo.tipo, produtos } : null
}

/** Versões especiais que ninguém quer dizer com o nome simples: "ovos" não são de codorna nem de Páscoa. */
const VERSOES_ESPECIAIS = ['codorna', 'conserva', 'chocolate', 'sem gluten']

/** Item fresco ou de bicho só vale na própria categoria: "batata" não é batata congelada. */
const CATEGORIA_DO_FRESCO: Partial<Record<SetorMercadoId, string>> = {
  hortifruti: 'cat-hortifruti',
  acougue: 'cat-carnes',
  padaria: 'cat-padaria',
  pet: 'cat-pet',
}

/** Marca ou variedade digitada não pode virar "qualquer marca". */
function tipoCobreAsPalavras(grupo: GrupoDeTipo, palavras: string[]): boolean {
  const doTipo = new Set(normalizar(grupo.tipo.nome).split(/\s+/).map(semPlural))
  return palavras.every((palavra) => doTipo.has(semPlural(palavra)))
}

/** Digitação pela metade: "caf" e "cafe em p" ainda são "Café em pó". */
function tipoComecaCom(grupo: GrupoDeTipo, palavras: string[]): boolean {
  const doTipo = normalizar(grupo.tipo.nome).split(/\s+/)
  return palavras.every((palavra) => doTipo.some((p) => p.startsWith(semPlural(palavra))))
}

export function criarPareador(fonte: FonteDeProdutos): Pareador {
  const indexados = fonte.produtos.map((produto) => ({ produto, texto: normalizar(produto.name) }))
  const porId = new Map(fonte.produtos.map((produto) => [produto.id, produto]))
  const ofertas = new Map<string, MenorOferta | null>()
  const achados = new Map<string, Equivalente | null>()

  // Filtro barato antes das expressões da busca: o resultado é o mesmo, com muito menos produtos.
  function buscarGrupos(palavras: string[], prefixo = false): GrupoDeTipo[] {
    const radicais = palavras.map(semPlural)
    const pedido = palavras.join(' ')
    const excluidas = VERSOES_ESPECIAIS.filter((versao) => !pedido.includes(versao))
    const candidatos = indexados.filter(
      ({ texto }) => radicais.every((r) => texto.includes(r)) && !excluidas.some((v) => texto.includes(v)),
    )
    const grupos = buscarNaLista(
      palavras,
      candidatos.map(({ produto }) => produto),
    )
    return grupos.flatMap((grupo) => soOItem(grupo, palavras, prefixo) ?? [])
  }

  function menorOferta(produtoId: string): MenorOferta | null {
    const guardada = ofertas.get(produtoId)
    if (guardada !== undefined) return guardada
    let menor: MenorOferta | null = null
    if (lerGenerico(produtoId)) {
      for (const produto of produtosDoGenerico(produtoId, fonte.produtos)) {
        const oferta = fonte.menorOferta(produto.id)
        if (oferta && (!menor || oferta.preco < menor.preco)) menor = oferta
      }
    } else {
      menor = fonte.menorOferta(produtoId)
    }
    ofertas.set(produtoId, menor)
    return menor
  }

  function porProdutoId(produtoId: string): Equivalente | null {
    const lido = lerGenerico(produtoId)
    if (lido) {
      if (!menorOferta(produtoId)) return null
      return { produtoId, nome: `${lido.tipo.nome} ${rotuloDoTamanho(lido.tamanho)}`, tamanho: lido.tamanho }
    }
    const produto = porId.get(fonte.idAtual?.(produtoId) ?? produtoId)
    return produto ? { produtoId: produto.id, nome: produto.name, tamanho: tamanhoDe(produto) } : null
  }

  function escolherProduto(produtos: Product[], tamanho: string | null): Equivalente | null {
    const [melhor] = produtos
      .filter((p) => tamanho === null || tamanhoDe(p) === tamanho)
      .map((produto) => ({ produto, preco: menorOferta(produto.id)?.preco ?? Infinity }))
      .sort(
        (a, b) =>
          fonte.qtdMercados(b.produto.id) - fonte.qtdMercados(a.produto.id) ||
          a.preco - b.preco ||
          a.produto.id.localeCompare(b.produto.id),
      )
    if (!melhor || melhor.preco === Infinity) return null
    return { produtoId: melhor.produto.id, nome: melhor.produto.name, tamanho: tamanhoDe(melhor.produto) }
  }

  function porNome(nome: string, unidade: UnidadeItem): Equivalente | null {
    const { palavras, tamanho: digitado } = prepararBusca(nome)
    if (palavras.length === 0) return null
    const categoriaFresca = CATEGORIA_DO_FRESCO[sugerirSetor(nome)]
    // Fresco sem tamanho ("tomate") é vendido solto: qualquer embalagem da base seria um chute.
    if (categoriaFresca && !digitado && !TAMANHO_DA_MEDIDA[unidade]) return null
    const grupo = buscarGrupos(palavras).flatMap((achado) => {
      const produtos = categoriaFresca
        ? achado.produtos.filter((p) => p.categoryId === categoriaFresca)
        : achado.produtos
      return produtos.length > 0 ? [{ tipo: achado.tipo, produtos }] : []
    })[0]
    if (!grupo) return null
    const tamanhos = tamanhosDe(grupo.produtos)
    // Tamanho pedido que a base não tem: sem equivalente, em vez de preço de outra embalagem.
    if (digitado && !tamanhos.includes(digitado)) return null
    const daMedida = TAMANHO_DA_MEDIDA[unidade]
    if (categoriaFresca && !digitado && !(daMedida && tamanhos.includes(daMedida))) return null
    const tamanho = digitado ?? (daMedida && tamanhos.includes(daMedida) ? daMedida : (tamanhos[0] ?? null))
    if (tamanho && grupo.tipo.generico && tipoCobreAsPalavras(grupo, palavras)) {
      return porProdutoId(idGenerico(grupo.tipo.id, tamanho))
    }
    return escolherProduto(grupo.produtos, tamanho)
  }

  return {
    menorOferta,
    achar({ nome, unidade = 'un', produtoId }) {
      const chave = `${produtoId ?? ''}|${unidade}|${nome}`
      const guardado = achados.get(chave)
      if (guardado !== undefined) return guardado
      const achado = (produtoId ? porProdutoId(produtoId) : null) ?? porNome(nome, unidade)
      achados.set(chave, achado)
      return achado
    },
    sugerir(texto) {
      const lido = prepararBusca(texto)
      const { tamanho } = lido
      // "arroz 5": o número ainda sem unidade é um tamanho pela metade, não uma palavra.
      const palavras = lido.palavras.filter((p) => !/^\d+$/.test(p))
      if (palavras.join('').length < 2) return []
      const sugestoes = buscarGrupos(palavras, true).flatMap((grupo): Sugestao[] => {
        const tamanhos = tamanhosDe(grupo.produtos).filter((t) => !tamanho || t === tamanho)
        if (grupo.tipo.generico && tipoComecaCom(grupo, palavras)) {
          return tamanhos.slice(0, TAMANHOS_POR_TIPO).map((t) => ({
            produtoId: idGenerico(grupo.tipo.id, t),
            nome: `${grupo.tipo.nome} ${rotuloDoTamanho(t)}`,
          }))
        }
        const produto = escolherProduto(grupo.produtos, tamanho)
        return produto ? [{ produtoId: produto.produtoId, nome: produto.nome }] : []
      })
      return sugestoes.slice(0, MAX_SUGESTOES)
    },
  }
}

/**
 * Quantas embalagens do produto a linha pede; null quando a unidade não converte com segurança
 * (fardo, caixa, dúzia, g, ml ou kg de um produto que não é de 1 kg).
 */
export function embalagensDaLinha(
  quantidade: number,
  unidade: UnidadeItem = 'un',
  tamanho: string | null,
): number | null {
  if (UNIDADES_DE_EMBALAGEM.has(unidade)) return quantidade
  const medida = TAMANHO_DA_MEDIDA[unidade]
  return medida && medida === tamanho ? quantidade : null
}
