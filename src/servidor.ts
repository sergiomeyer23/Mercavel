// Base completa, lida no servidor (build da Vercel). Nada daqui vai pro navegador: só as páginas do
// src/app importam este arquivo, pra montar o resumo da home, as páginas de produto, os títulos e o sitemap.
import categoriesJson from './data/categories.json'
import coletasJson from './data/coletas.json'
import eansJson from './data/ean-produtos.json'
import fusoesJson from './data/fusoes.json'
import marketsJson from './data/markets.json'
import pricesJson from './data/prices.json'
import productsJson from './data/products.json'
import { agruparPorProduto, precosDisponiveis } from './calculos'
import { expandirPrecos, expandirProdutos } from './compacto'
import type { PrecoCompacto, ProdutoCompacto } from './compacto'
import { carregarHistoricoInteiro, diaDeBrasilia } from './historico'
import { contarQuedasAparentes, listarQuedas } from './quedas'
import { montarResumoHome } from './resumo-home'
import type { Category, Market, Product } from './types'

export const categoriasDoServidor = categoriesJson as Category[]
export const mercadosDoServidor = marketsJson as Market[]
export const coletasDoServidor: Record<string, string> = coletasJson
export const produtosDoServidor = expandirProdutos(
  productsJson as ProdutoCompacto[],
  eansJson as Record<string, string>,
)
const precos = expandirPrecos(pricesJson as PrecoCompacto[], coletasDoServidor)
export const precosDoServidor = precos
const porProduto = agruparPorProduto(precos)
const porId = new Map(produtosDoServidor.map((p) => [p.id, p]))

// mesma regra do acharProduto do site: id exato, ou o final do id (o nome pode mudar no mercado)
const sufixo = (id: string) => id.slice(id.lastIndexOf('-') + 1)
const porSufixo = new Map<string, Product | null>()
for (const p of produtosDoServidor) {
  const s = sufixo(p.id)
  porSufixo.set(s, porSufixo.has(s) ? null : p)
}

// apelidos de produtos fundidos (3o passe): id antigo -> id novo
const apelidos = new Map(Object.entries((fusoesJson as { porId: Record<string, string> }).porId ?? {}))

export function produtoNoServidor(id: string): Product | undefined {
  const direto = porId.get(id)
  if (direto) return direto
  // id de produto fundido: a URL antiga redireciona (permanentRedirect) pro sobrevivente
  const apelido = apelidos.get(id)
  if (apelido) return porId.get(apelido)
  return porSufixo.get(sufixo(id)) ?? undefined
}

// menor preço com estoque e em quantos mercados ele aparece
export function menorPrecoNoServidor(id: string) {
  const lista = precosDisponiveis(porProduto.get(id))
  return lista.length > 0 ? { valor: lista[0].price, mercados: lista.length } : null
}

export function resumoHomeNoServidor() {
  return montarResumoHome(categoriasDoServidor, produtosDoServidor, precos)
}

// coleta mais recente entre os mercados (ISO)
export function ultimaColetaNoServidor() {
  return Object.values(coletasDoServidor).sort().at(-1)
}

// quedas de preço de verdade da semana, medidas no build contra o histórico de 30 dias
export async function quedasNoServidor() {
  const historico = await carregarHistoricoInteiro()
  const hoje = diaDeBrasilia(ultimaColetaNoServidor() ?? new Date().toISOString())
  const precosDe = (id: string) => precosDisponiveis(porProduto.get(id))
  const historicoDe = (id: string) => historico[id]
  return {
    hoje,
    quedas: listarQuedas(produtosDoServidor, precosDe, historicoDe, hoje),
    aparentes: contarQuedasAparentes(produtosDoServidor, precosDe, historicoDe, hoje),
  }
}
