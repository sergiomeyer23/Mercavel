import type { Brand } from './components/brand/brand-config'

export interface LinkDoSite {
  to: string
  texto: string
  marca?: Brand
}

/** Destinos do menu global: cabeçalho, menu do celular e "Menu do site" da lista. */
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
