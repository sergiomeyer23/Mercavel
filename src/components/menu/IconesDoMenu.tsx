import type { ReactNode } from 'react'
import type { IconeDoMenu } from '../../links-do-site'
import BrandSymbol from '../brand/BrandSymbol'
import type { Brand } from '../brand/brand-config'

type Desenho = Extract<IconeDoMenu, { desenho: string }>['desenho']

const traco = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

const DESENHOS: Record<Desenho, ReactNode> = {
  categorias: (
    <path
      fill="currentColor"
      d="M5 4h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm9 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM5 13h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1zm9 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z"
    />
  ),
  clubes: (
    <g fill="currentColor">
      <circle cx="9" cy="8.5" r="3.5" />
      <circle cx="16.5" cy="9" r="2.8" />
      <path d="M2.5 19c0-3.6 2.9-5.5 6.5-5.5s6.5 1.9 6.5 5.5zM17 19h4.5c0-3.2-2-5-5-5-.6 0-1.1.1-1.6.2 1.3 1.2 2.1 2.8 2.1 4.8z" />
    </g>
  ),
  economia: (
    <g {...traco}>
      <path d="M4 4v14a2 2 0 0 0 2 2h14" />
      <path d="M8 14l3.5-4 3 2.5L19 7.5" />
    </g>
  ),
  empresas: (
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M8 7V5.5A1.5 1.5 0 0 1 9.500 4h5A1.500 1.500 0 0 1 16 5.500V7h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zm2 0h4V6h-4z"
    />
  ),
  precificacao: (
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M4 5.500A1.500 1.500 0 0 1 5.500 4h6.300a2 2 0 0 1 1.400.6l6.800 6.800a2 2 0 0 1 0 2.800l-5.800 5.800a2 2 0 0 1-2.800 0l-6.800-6.800a2 2 0 0 1-.6-1.400zM8.500 10a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z"
    />
  ),
  info: (
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zm-1.100 8v6h2.200v-6zM12 7a1.300 1.300 0 1 0 0 2.600A1.300 1.300 0 0 0 12 7z"
    />
  ),
  base: (
    <g {...traco}>
      <ellipse cx="12" cy="6" rx="7" ry="2.800" />
      <path d="M5 6v4c0 1.500 3.100 2.800 7 2.800s7-1.300 7-2.800V6M5 10v4c0 1.500 3.100 2.800 7 2.800s7-1.300 7-2.800v-4M5 14v4c0 1.500 3.100 2.800 7 2.800s7-1.300 7-2.800v-4" />
    </g>
  ),
  coracao: (
    <path
      {...traco}
      d="M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7a4.300 4.300 0 0 1 7.500 2.800C19.500 15.400 12 20 12 20z"
    />
  ),
}

const FUNDO_DA_MARCA: Record<Brand, string> = {
  mercavel: 'bg-mavi-suave',
  bombavel: 'bg-amber-100',
  medivel: 'bg-farma-50',
}

export function QuadroDoIcone({ icone }: { icone: IconeDoMenu }) {
  const quadro = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl'
  if ('marca' in icone) {
    return (
      <span className={`${quadro} ${FUNDO_DA_MARCA[icone.marca]}`}>
        <BrandSymbol brand={icone.marca} size={22} />
      </span>
    )
  }
  return (
    <span className={`${quadro} bg-mavi-fundo text-mavi-texto`}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="h-5 w-5">
        {DESENHOS[icone.desenho]}
      </svg>
    </span>
  )
}
