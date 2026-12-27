'use client'

import type { ReactNode } from 'react'
import { Link } from '../../navegacao'
import { useCesta } from '../../context/BasketContext'
import { hrefBotaoListaTopo, rotuloBotaoListaTopo } from '../../lista-unificada'
import { IconeLista } from './Icones'
import BrandLogo from '../brand/BrandLogo'

// Topo fixo e enxuto da home: logo à esquerda, apenas Economia e Lista à direita,
// e linha de confiança com data e hora reais da última coleta sempre visível.
export default function BarraDoPortal({ atualizado, logo }: { atualizado: string | null; logo?: ReactNode }) {
  const { qtdItens } = useCesta()

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-tinta-900 focus:shadow"
      >
        Pular para o conteúdo
      </a>
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="flex min-h-14 items-center justify-between gap-2 py-2">
          <Link to="/" aria-label="Mercavel, página inicial" className="flex shrink-0 items-center">
            {logo ?? <BrandLogo brand="mercavel" size={30} theme="light" />}
          </Link>

          <nav aria-label="Principal" className="flex items-center gap-1.5 sm:gap-2">
            <Link
              to="/dashboard"
              className="inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-semibold text-tinta-900 hover:bg-slate-100"
            >
              Economia
            </Link>
            <Link
              to={hrefBotaoListaTopo(qtdItens)}
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full bg-marca-500 px-3.5 py-2 text-sm font-bold text-tinta-900 hover:bg-marca-400"
            >
              <IconeLista className="h-4 w-4 shrink-0" />
              <span>{rotuloBotaoListaTopo(qtdItens)}</span>
            </Link>
          </nav>
        </div>

        {atualizado && (
          <p className="flex items-center gap-1.5 border-t border-slate-100 py-1.5 text-xs text-slate-600">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-marca-500" />
            <span>Preços de Cascavel, atualizados em {atualizado}</span>
          </p>
        )}
      </div>
    </header>
  )
}
