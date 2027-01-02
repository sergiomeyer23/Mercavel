'use client'

import type { ReactNode } from 'react'
import { useListaAtual } from '../../gondola/lista-atual'
import { HREF_BOTAO_LISTA_TOPO, rotuloBotaoListaTopo } from '../../lista-unificada'
import { Link } from '../../navegacao'
import BrandLogo from '../brand/BrandLogo'
import { IconeLista } from './Icones'

// Topo fino da home (64px): logo e contador da lista. Economia sai do celular para o contador
// caber inteiro; o link continua no rodapé e no radar.
export default function BarraDoPortal({ atualizado, logo }: { atualizado: string | null; logo?: ReactNode }) {
  const { pendentes } = useListaAtual()

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-mavi-borda/60 bg-white">
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-mavi-texto focus:shadow"
        >
          Pular para o conteúdo
        </a>
        <div className="mx-auto flex h-[63px] max-w-5xl items-center justify-between gap-2 px-4 sm:px-6">
          <Link to="/" aria-label="Mercavel, página inicial" className="flex shrink-0 items-center">
            {logo ?? <BrandLogo brand="mercavel" size={30} theme="light" />}
          </Link>

          <nav aria-label="Principal" className="flex items-center gap-2">
            <Link
              to="/dashboard"
              className="hidden min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-semibold text-mavi-texto hover:bg-slate-100 sm:inline-flex"
            >
              Economia
            </Link>
            <Link
              to={HREF_BOTAO_LISTA_TOPO}
              className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-2xl bg-mavi-primario px-4 text-base font-semibold text-white hover:brightness-95"
            >
              <IconeLista className="h-5 w-5 shrink-0" />
              <span>{rotuloBotaoListaTopo(pendentes.length)}</span>
            </Link>
          </nav>
        </div>
      </header>

      {atualizado && (
        <div className="bg-mavi-fundo">
          <p className="mx-auto flex max-w-5xl items-center gap-2 px-4 pt-2 text-[13px] leading-5 text-mavi-apoio sm:px-6">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-mavi-primario" />
            <span>Preços de Cascavel, atualizados em {atualizado}</span>
          </p>
        </div>
      )}
    </>
  )
}
