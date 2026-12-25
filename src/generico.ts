// item genérico da lista ("Café em pó 500 g"): em cada mercado vale o menor preço em estoque
// daquele tipo e tamanho. O id não usa ":" nem "," porque entra no link de compartilhar a cesta.
import { acharTipo, classificar } from './taxonomia'
import type { Price, Product } from './types'

// "500g", "1000ml", "12un"; null quando o tamanho da base não serve pra comparar
export function tamanhoDe(p: Pick<Product, 'name' | 'quantity' | 'quantityUnit'>): string | null {
  const u = p.quantityUnit.toLowerCase()
  const fator = u === 'kg' || u === 'l' ? 1000 : 1
  const base = u === 'kg' || u === 'g' ? 'g' : u === 'l' || u === 'ml' ? 'ml' : u === 'un' ? 'un' : null
  if (!base || !(p.quantity > 0)) return null
  // pacote cadastrado como "1 un" (ex.: "Leve 16 Pague 15"): não dá pra saber quantas vêm
  if (base === 'un' && p.quantity <= 1 && /leve|\d+ ?(c[aá]psulas|unidades|rolos|un\b)/i.test(p.name)) return null
  return `${Math.round(p.quantity * fator * 1000) / 1000}${base}`
}

export function rotuloDoTamanho(tamanho: string) {
  const n = parseFloat(tamanho)
  const base = tamanho.replace(/^[\d.]+/, '')
  const numero = (v: number) => v.toLocaleString('pt-BR')
  if (base === 'g') return n >= 1000 ? `${numero(n / 1000)} kg` : `${numero(n)} g`
  if (base === 'ml') return n >= 1000 ? `${numero(n / 1000)} L` : `${numero(n)} ml`
  return `${numero(n)} un`
}

export const idGenerico = (tipoId: string, tamanho: string) => `tipo~${tipoId}~${tamanho}`

export function lerGenerico(id: string) {
  const [prefixo, tipoId, tamanho] = id.split('~')
  if (prefixo !== 'tipo' || !tamanho || !/^[\d.]+(g|ml|un)$/.test(tamanho)) return null
  const tipo = acharTipo(tipoId)
  return tipo?.generico ? { tipo, tamanho } : null
}

export function produtosDoGenerico(id: string, produtos: Product[]) {
  const lido = lerGenerico(id)
  if (!lido) return []
  return produtos.filter((p) => tamanhoDe(p) === lido.tamanho && classificar(p).id === lido.tipo.id)
}

// o "produto" que a cesta e a lista mostram; não entra na lista de produtos do site
export function produtoGenerico(id: string): Product | null {
  const lido = lerGenerico(id)
  if (!lido) return null
  const { tipo, tamanho } = lido
  const [quantidade, unidade] = [parseFloat(tamanho), tamanho.replace(/^[\d.]+/, '')]
  return {
    id,
    name: `${tipo.nome} ${rotuloDoTamanho(tamanho)} (mais barato de cada mercado)`,
    brand: '',
    ean: '',
    unit: unidade,
    quantity: quantidade,
    quantityUnit: unidade,
    categoryId: tipo.categoriaId,
  }
}

// junta os preços de todos os produtos do tipo; origemId diz qual produto cada preço é
export function precosGenericos(id: string, produtos: Product[], precosDe: (productId: string) => Price[] | undefined) {
  return produtosDoGenerico(id, produtos).flatMap((p) =>
    (precosDe(p.id) ?? []).map((preco): Price => ({ ...preco, productId: id, origemId: p.id })),
  )
}
