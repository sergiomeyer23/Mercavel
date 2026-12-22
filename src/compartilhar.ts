// Compartilhar a cesta no WhatsApp: monta o texto com os números reais da cesta
// otimizada (cada item no mercado mais barato) e o link do wa.me. Nada aqui lê
// a base: quem chama passa a cesta já dividida e como resolver os nomes.

import type { CestaDividida } from './cestaOtimizada'
import type { Queda } from './quedas'
import { brl } from './utils'

export const URL_MERCAVEL = 'https://www.mercavel.com.br'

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

// ---------------------------------------------------------------------------
// Compartilhar um achado (um produto, um combustível, um remédio): texto curto, com os números que o
// card mostra e o link da página, pronto para o WhatsApp. Só mostra o que existe: sem comparação, sem frase de economia.

const enlace = (texto: string) => `https://wa.me/?text=${encodeURIComponent(texto)}`

// 2026-12-06 -> 06/12
function diaMes(iso: string): string {
  const [, mes, dia] = iso.slice(0, 10).split('-')
  return mes && dia ? `${dia}/${mes}` : iso
}

export function linkAchadoProduto(a: {
  id: string
  nome: string
  /** clube: nome do programa, quando o menor preço só vale pra quem é cadastrado */
  menor: { mercado: string; preco: number; dataColeta: string; clube?: string; precoNormal?: number }
  /** o mercado mais caro, quando há mais de um preço */
  maior?: { mercado: string; preco: number }
}): string {
  const dif = a.maior ? a.maior.preco - a.menor.preco : 0
  const comparacao = dif > 0 && a.maior ? `, ${brl(dif)} a menos que no ${a.maior.mercado}` : ''
  const normal = a.menor.precoNormal === undefined ? '' : `, ${brl(a.menor.precoNormal)} sem clube`
  const clube = a.menor.clube ? ` com o ${a.menor.clube} (exige cadastro${normal})` : ''
  const texto =
    `${a.nome}: ${brl(a.menor.preco)} no ${a.menor.mercado}${clube}${comparacao} (coleta de ${diaMes(a.menor.dataColeta)}). ` +
    `Compare nos mercados de Cascavel: ${URL_MERCAVEL}/produto/${a.id}`
  return enlace(texto)
}

export function linkAchadoCombustivel(a: {
  combustivel: string
  unidade: string
  preco: number
  posto: string
  dataColeta: string
  abaixoDaMedia: number
}): string {
  const media = a.abaixoDaMedia > 0 ? `, ${brl(a.abaixoDaMedia)} abaixo da média dos postos de Cascavel` : ''
  const texto =
    `${a.combustivel}: a partir de ${brl(a.preco)} por ${a.unidade} no ${a.posto}${media} ` +
    `(pesquisa da ANP de ${diaMes(a.dataColeta)}). Veja os postos: ${URL_MERCAVEL}/bomba`
  return enlace(texto)
}

export function linkAchadoFarmacia(a: { nome: string; farmacia: string; preco: number; dataColeta: string }): string {
  const texto =
    `${a.nome}: ${brl(a.preco)} na ${a.farmacia} (coleta de ${diaMes(a.dataColeta)}). ` +
    `Compare nas farmácias de Cascavel: ${URL_MERCAVEL}/medivel?q=${encodeURIComponent(a.nome)}`
  return enlace(texto)
}

/** Lista da semana: o texto pronto pro canal ou grupo de WhatsApp (o negrito do WhatsApp é com asterisco). */
export function textoListaDaSemana(lista: Queda[], nomeDoMercado: (marketId: string) => string, hoje: string): string {
  if (lista.length === 0) return ''
  return [
    `*Baixou de verdade em Cascavel* (${diaMes(hoje)})`,
    '',
    ...lista.map(
      (q, i) => `${i + 1}. ${q.produto.name}: *${brl(q.agora)}* no ${nomeDoMercado(q.marketId)} (antes ${brl(q.antes)})`,
    ),
    '',
    'Comparado com o menor preço do próprio mercado nas últimas semanas. Preço do site, pode mudar na loja.',
    `Lista completa: ${URL_MERCAVEL}/quedas`,
  ].join('\n')
}

export const linkWhatsAppTexto = enlace
