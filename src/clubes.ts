import { precoEfetivo, precosComClube } from './calculos'
import type { PrecoDeClube, Price, Product } from './types'

// uma oferta de clube: o mesmo produto em dois clubes são duas ofertas
export interface OfertaDeClube {
  produto: Product
  preco: Price
  clube: PrecoDeClube
  // quanto o clube abate do preço normal do próprio mercado, de 0 a 1
  desconto: number
  // outro mercado que vende por menos que esta oferta (pode ser o preço normal dele ou o de outro clube)
  maisBarato: Price | null
}

export interface GrupoDeClube {
  // vai na URL: "Meu Atacadão" -> "meu-atacadao"
  slug: string
  nome: string
  marketId: string
  ofertas: OfertaDeClube[]
}

export type OrdemDeClube = 'desconto' | 'menor' | 'vence' | 'nome'

export function slugDoClube(nome: string) {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

// todas as ofertas de clube da base, separadas por clube; o clube com mais ofertas vem primeiro
export function agruparPorClube(produtos: Product[], precosDe: (id: string) => Price[] | undefined): GrupoDeClube[] {
  const grupos = new Map<string, GrupoDeClube>()
  for (const produto of produtos) {
    const todos = precosComClube(precosDe(produto.id))
    for (const preco of todos) {
      const clube = preco.club
      if (!clube) continue
      const slug = slugDoClube(clube.name)
      let grupo = grupos.get(slug)
      if (!grupo) {
        grupo = { slug, nome: clube.name, marketId: preco.marketId, ofertas: [] }
        grupos.set(slug, grupo)
      }
      grupo.ofertas.push({
        produto,
        preco,
        clube,
        desconto: 1 - clube.price / preco.price,
        maisBarato: precoEfetivo(todos[0]) < clube.price ? todos[0] : null,
      })
    }
  }
  return [...grupos.values()].sort((a, b) => b.ofertas.length - a.ofertas.length || a.nome.localeCompare(b.nome, 'pt-BR'))
}

// Os clubes que existem nos mercados de Cascavel e por que cada um pode estar sem oferta no dia.
// Fontes e datas de conferência: docs/clubes.md.
const CLUBES_DA_CIDADE: { nome: string; marketId: string; semOferta: string }[] = [
  { nome: 'Clubi', marketId: 'irani', semOferta: 'A loja online não está mostrando preço de clube agora. Volta aqui quando ela publicar.' },
  { nome: 'Clube Riviera', marketId: 'riviera', semOferta: 'A loja online não está mostrando preço de clube agora. Volta aqui quando ela publicar.' },
  { nome: 'ClubeFato', marketId: 'muffato', semOferta: 'O último encarte venceu e o novo ainda não foi lido.' },
  { nome: 'Meu Atacadão', marketId: 'atacadao', semOferta: 'O último encarte venceu e o novo ainda não foi lido.' },
  { nome: 'Sou Festval', marketId: 'festval', semOferta: 'O preço só aparece no aplicativo do mercado, com cadastro.' },
]

// sem isto, o clube sem oferta some da página e parece esquecimento
export function clubesSemOferta(grupos: GrupoDeClube[]) {
  const comOferta = new Set(grupos.map((g) => g.slug))
  return CLUBES_DA_CIDADE.filter((c) => !comOferta.has(slugDoClube(c.nome)))
}

export function ordenarOfertas(ofertas: OfertaDeClube[], ordem: OrdemDeClube): OfertaDeClube[] {
  const porNome = (a: OfertaDeClube, b: OfertaDeClube) => a.produto.name.localeCompare(b.produto.name, 'pt-BR')
  const comparar: Record<OrdemDeClube, (a: OfertaDeClube, b: OfertaDeClube) => number> = {
    desconto: (a, b) => b.desconto - a.desconto,
    menor: (a, b) => a.clube.price - b.clube.price,
    // oferta sem data informada vai pro fim
    vence: (a, b) => (a.clube.until ?? '9999').localeCompare(b.clube.until ?? '9999'),
    nome: porNome,
  }
  return [...ofertas].sort((a, b) => comparar[ordem](a, b) || porNome(a, b))
}
