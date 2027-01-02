import type { Brand } from './components/brand/brand-config'
import type { NomeEvento } from './eventos'

export interface LinkDoSite {
  to: string
  texto: string
  marca?: Brand
}

/** Destinos do menu global: cabeçalho do desktop e "Menu do site" da lista. */
export const LINKS_DO_SITE: LinkDoSite[] = [
  { to: '/supermercados', texto: 'Mercavel', marca: 'mercavel' },
  { to: '/bomba', texto: 'Bombavel', marca: 'bombavel' },
  { to: '/medivel', texto: 'Medivel', marca: 'medivel' },
  { to: '/categorias', texto: 'Categorias' },
  { to: '/mercados', texto: 'Empresas' },
  { to: '/clubes', texto: 'Clubes' },
  { to: '/dashboard', texto: 'Economia' },
  { to: '/precificacao', texto: 'Precificação' },
  { to: '/contribuir', texto: 'Contribuir' },
]

export const ANCORA_COMO_FUNCIONA = 'como-funciona'
export const ANCORA_ORIGEM_PRECOS = 'origem-precos'

/** Contagens reais que aparecem nas descrições do menu. */
export interface ResumoDoMenu {
  produtos: number
  postos: number
  precosDeFarmacia: number
}

export type IconeDoMenu =
  | { marca: Brand }
  | { desenho: 'categorias' | 'clubes' | 'economia' | 'empresas' | 'precificacao' | 'info' | 'base' | 'coracao' }

export interface ItemDoMenu {
  to: string
  texto: string
  icone: IconeDoMenu
  /** Sem o resumo (ainda não chegou ou falhou) sobra só a marca: contagem nunca é inventada. */
  descricao?: (resumo: ResumoDoMenu | null) => string | null
  evento?: NomeEvento
}

export interface GrupoDoMenu {
  rotulo: string
  itens: ItemDoMenu[]
}

const contar = (n: number): string => n.toLocaleString('pt-BR')

/** Menu do celular (despacho da home, 02/01/2027): os mesmos destinos, agrupados pelo que se decide junto. */
export const GRUPOS_DO_MENU: GrupoDoMenu[] = [
  {
    rotulo: 'Comparar',
    itens: [
      {
        to: '/supermercados',
        texto: 'Mercados',
        icone: { marca: 'mercavel' },
        descricao: (r) => (r ? `${contar(r.produtos)} produtos em Cascavel` : null),
      },
      {
        to: '/bomba',
        texto: 'Combustível',
        icone: { marca: 'bombavel' },
        descricao: (r) => (r ? `Bombavel · ${contar(r.postos)} postos` : 'Bombavel'),
        evento: 'clique_combustivel',
      },
      {
        to: '/medivel',
        texto: 'Farmácia',
        icone: { marca: 'medivel' },
        descricao: (r) => (r ? `Medivel · ${contar(r.precosDeFarmacia)} preços` : 'Medivel'),
        evento: 'clique_farmacia',
      },
    ],
  },
  {
    rotulo: 'Descobrir',
    itens: [
      { to: '/categorias', texto: 'Categorias', icone: { desenho: 'categorias' } },
      { to: '/clubes', texto: 'Clubes', icone: { desenho: 'clubes' } },
      { to: '/dashboard', texto: 'Economia', icone: { desenho: 'economia' } },
    ],
  },
  {
    rotulo: 'Para empresas',
    itens: [
      { to: '/mercados', texto: 'Empresas', icone: { desenho: 'empresas' } },
      { to: '/precificacao', texto: 'Precificação', icone: { desenho: 'precificacao' } },
    ],
  },
  {
    rotulo: 'Mercavel',
    itens: [
      { to: `/#${ANCORA_COMO_FUNCIONA}`, texto: 'Como funciona', icone: { desenho: 'info' } },
      { to: `/#${ANCORA_ORIGEM_PRECOS}`, texto: 'De onde vêm os preços', icone: { desenho: 'base' } },
      { to: '/contribuir', texto: 'Contribuir', icone: { desenho: 'coracao' } },
    ],
  },
]
