'use client'

import type { ReactNode } from 'react'
import { useListaAtual } from '../../gondola/lista-atual'
import type { ResumoDoMenu } from '../../links-do-site'
import { HREF_BOTAO_LISTA_TOPO, rotuloBotaoListaTopo } from '../../lista-unificada'
import { Link } from '../../navegacao'
import BrandLogo from '../brand/BrandLogo'
import { contarItensPendentes } from '../mavi/textos-painel'
import { BotaoDoMenu } from '../menu/BotaoDoMenu'
import { IconeLista } from './Icones'

interface PropsBarraDoPortal {
  atualizado: string | null
  logo?: ReactNode
  resumoMenu?: ResumoDoMenu
}

// Topo fino da home: logo, lista e, no celular, o menu. No celular a pílula é verde clara porque o
// único botão forte da primeira tela é o Comparar da busca; do tablet para cima nada mudou.
export default function BarraDoPortal({ atualizado, logo, resumoMenu }: PropsBarraDoPortal) {
  const { pendentes } = useListaAtual()
  const n = pendentes.length

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-mavi-borda/60 bg-white">
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-mavi-texto focus:shadow"
        >
          Pular para o conteúdo
        </a>
        <div className="mx-auto flex h-[59px] max-w-5xl items-center justify-between gap-2 px-4 sm:px-6 md:h-[63px]">
          <Link to="/" aria-label="Mercavel, página inicial" className="flex h-11 shrink-0 items-center">
            {logo ?? <BrandLogo brand="mercavel" size={30} theme="light" />}
          </Link>

          <nav aria-label="Principal" className="flex items-center gap-1 md:gap-2">
            <Link
              to="/dashboard"
              className="hidden min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-semibold text-mavi-texto hover:bg-slate-100 sm:inline-flex"
            >
              Economia
            </Link>
            <Link
              to={HREF_BOTAO_LISTA_TOPO}
              className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-2xl bg-mavi-claro px-3.5 text-base font-semibold text-mavi-escuro hover:brightness-95 md:h-12 md:bg-mavi-primario md:px-4 md:text-white"
            >
              <IconeLista className="h-5 w-5 shrink-0" />
              <span className="max-md:hidden">{rotuloBotaoListaTopo(n)}</span>
              <span aria-hidden="true" className="md:hidden">
                {rotuloBotaoListaTopo(n)}
              </span>
              <span className="sr-only md:hidden">
                {n > 0 ? `Lista com ${contarItensPendentes(n)}` : 'Lista sem itens pendentes'}
              </span>
            </Link>
            <BotaoDoMenu resumoInicial={resumoMenu} />
          </nav>
        </div>
      </header>

      {atualizado && (
        <div className="bg-mavi-fundo">
          <p className="mx-auto flex max-w-5xl items-center gap-2 px-4 pt-2 text-[13px] leading-5 text-mavi-apoio max-[380px]:tracking-tight sm:px-6">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-mavi-primario" />
            <span>Preços de Cascavel · atualizados em {atualizado}</span>
          </p>
        </div>
      )}
    </>
  )
}
