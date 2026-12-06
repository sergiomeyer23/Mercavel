// Compartilhar a cesta no WhatsApp: monta o texto com os números reais da cesta
// otimizada (cada item no mercado mais barato) e o link do wa.me. Nada aqui lê
// a base: quem chama passa a cesta já dividida e como resolver os nomes.

import type { CestaDividida } from './cestaOtimizada'
import { brl } from './utils'

export const URL_MERCAVEL = 'https://mercavel.vercel.app'

export function textoCompartilharCesta(
  dividida: CestaDividida,
  nomeDoProduto: (productId: string) => string,
  nomeDoMercado: (marketId: string) => string,
): string {
  if (dividida.compras.length === 0) return ''
  const linhas = ['Minha cesta no Mercavel 🧺']
  for (const compra of dividida.compras) {
    for (const item of compra.itens) {
      const qtd = item.qtd > 1 ? `${item.qtd}× ` : ''
      linhas.push(`${qtd}${nomeDoProduto(item.productId)} — ${nomeDoMercado(compra.marketId)} ${brl(item.subtotal)}`)
    }
  }
  linhas.push(`Total: ${brl(dividida.total)}`)
  const ref = dividida.referencia
  if (dividida.economia !== null && dividida.economia > 0 && ref && ref.faltantes.length === 0) {
    linhas.push(`Economizei ${brl(dividida.economia)} em relação a comprar tudo no ${nomeDoMercado(ref.marketId)}`)
  }
  if (dividida.semPreco.length > 0) {
    linhas.push(`sem preço em nenhum mercado: ${dividida.semPreco.map(nomeDoProduto).join(', ')}`)
  }
  linhas.push(URL_MERCAVEL)
  return linhas.join('\n')
}

export function linkWhatsAppCesta(
  dividida: CestaDividida,
  nomeDoProduto: (productId: string) => string,
  nomeDoMercado: (marketId: string) => string,
): string {
  const texto = textoCompartilharCesta(dividida, nomeDoProduto, nomeDoMercado)
  if (!texto) return ''
  return `https://wa.me/?text=${encodeURIComponent(texto)}`
}
