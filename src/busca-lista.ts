// busca e ranking da lista de compras: que TIPOS de item a pessoa quer e quais os mais baratos
import { tamanhoDe } from './generico'
import { classificar, type Tipo } from './taxonomia'
import type { Product } from './types'

export interface GrupoDeTipo {
  tipo: Tipo
  produtos: Product[]
}

const normalizar = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

export function agruparPorTipo(produtos: Product[]): GrupoDeTipo[] {
  const grupos = new Map<string, GrupoDeTipo>()
  for (const p of produtos) {
    const tipo = classificar(p)
    const grupo = grupos.get(tipo.id)
    if (grupo) grupo.produtos.push(p)
    else grupos.set(tipo.id, { tipo, produtos: [p] })
  }
  // "Outros" sempre por último
  return [...grupos.values()].sort(
    (a, b) => Number(a.tipo.nome === 'Outros') - Number(b.tipo.nome === 'Outros') || b.produtos.length - a.produtos.length,
  )
}

// o tipo que quase sempre é o que a pessoa quer quando há vários parecidos
const PRINCIPAIS = new Set([
  'cafe-em-po', 'leite-integral', 'arroz-branco', 'feijao-carioca', 'oleo-de-soja',
  'acucar', 'papel-higienico', 'lava-loucas', 'agua-mineral', 'cervejas',
])

// "arroz 5kg" -> palavras ["arroz"], tamanho "5000g"
export function lerBusca(busca: string) {
  let texto = normalizar(busca)
  let tamanho: string | null = null
  const achado = texto.match(/(?<![\w,.])(\d+(?:[.,]\d+)?) ?(kg|g|ml|l|un)\b/)
  if (achado) {
    tamanho = tamanhoDe({
      name: '',
      quantity: Number(achado[1].replace(',', '.')),
      quantityUnit: achado[2],
    })
    texto = texto.replace(achado[0], ' ')
  }
  return { palavras: texto.split(/\s+/).filter(Boolean), tamanho }
}

// tipos que SÃO o que foi buscado (nome do tipo ou começo do nome do produto); menções
// ("bebida láctea sabor café") só aparecem quando nenhum tipo é o item (ex.: busca por marca)
export function buscarNaLista(palavras: string[], produtos: Product[]): GrupoDeTipo[] {
  if (palavras.join('').length < 2) return []
  const escapadas = palavras.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/(?<=\w{3})s$/, ''))
  const casam = (padroes: RegExp[]) =>
    produtos.filter((p) => {
      const nome = normalizar(p.name)
      return padroes.every((r) => r.test(nome))
    })
  // palavra inteira primeiro ("sal" não é "salsicha"); se não der nada, vale o começo da palavra
  let achados = casam(escapadas.map((w) => new RegExp(`\\b${w}s?\\b`)))
  let primeira = new RegExp(`^${escapadas[0]}s?\\b`)
  if (achados.length === 0) {
    achados = casam(escapadas.map((w) => new RegExp(`\\b${w}`)))
    primeira = new RegExp(`^${escapadas[0]}`)
  }

  const grupos = agruparPorTipo(achados)
  const ehOItem = (g: GrupoDeTipo) =>
    primeira.test(normalizar(g.tipo.nome)) || g.produtos.some((p) => primeira.test(normalizar(p.name)))
  const itens = grupos.filter(ehOItem)
  if (itens.length === 0) return grupos
  const nota = (g: GrupoDeTipo) =>
    (primeira.test(normalizar(g.tipo.nome)) ? 2 : 0) + (PRINCIPAIS.has(g.tipo.id) ? 4 : 0)
  return itens.sort((a, b) => nota(b) - nota(a) || b.produtos.length - a.produtos.length)
}

// tamanhos do tipo, do mais comum pro menos comum
export function tamanhosDe(produtos: Product[]) {
  const vezes = new Map<string, number>()
  for (const p of produtos) {
    const t = tamanhoDe(p)
    if (t) vezes.set(t, (vezes.get(t) ?? 0) + 1)
  }
  return [...vezes.entries()].sort((a, b) => b[1] - a[1]).map(([tamanho]) => tamanho)
}

// do mais barato pro mais caro. Com um tamanho escolhido, pelo preço; misturando tamanhos,
// pelo preço por g/ml/un, pra sachê de 10 g não passar na frente do pacote de 500 g
export function melhoresPrecos(
  produtos: Product[],
  menorPreco: (productId: string) => number | undefined,
  tamanho: string | null,
) {
  return produtos
    .filter((p) => !tamanho || tamanhoDe(p) === tamanho)
    .flatMap((produto) => {
      const preco = menorPreco(produto.id)
      if (preco === undefined) return []
      return [{ produto, preco, nota: tamanho || !(produto.quantity > 0) ? preco : preco / parseFloat(tamanhoDe(produto) ?? 'Infinity') }]
    })
    .sort((a, b) => a.nota - b.nota || a.preco - b.preco)
}
