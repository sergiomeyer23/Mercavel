'use client'

import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { LINK_AVISAR_ERRO } from '../contato'
import { useListaAtual } from '../gondola/lista-atual'
import { LINKS_DO_SITE } from '../links-do-site'
import { HREF_BOTAO_LISTA_TOPO, rotuloBotaoListaTopo } from '../lista-unificada'
import { Link, NavLink } from '../navegacao'
import BrandLogo from './brand/BrandLogo'
import BrandSymbol from './brand/BrandSymbol'
import { BotaoDoMenu } from './menu/BotaoDoMenu'
import { CampoBusca } from './menu/CampoBusca'
import { IconeLista } from './portal/Icones'

const ROTA_LISTA = '/lista'

export default function Layout({ children }: { children: ReactNode }) {
  const { pendentes } = useListaAtual()
  const rota = usePathname()

  // a home (portal) tem topo, fundo e rodapé próprios, e a Mavi é tela cheia: sem cabeçalho claro
  if (rota === '/' || rota === '/mavi') return <>{children}</>

  // No celular a lista é tela de corredor: cabeçalho, busca e rodapé do site dão lugar à própria
  // barra dela, e os destinos ficam em "Menu do site". Do tablet para cima nada muda.
  const listaNoCelular = rota === ROTA_LISTA
  const foraDaListaNoCelular = listaNoCelular ? 'max-md:hidden' : ''

  return (
    // o respiro de baixo deixa o fim do rodapé alcançável acima do botão flutuante da Mavi
    <div
      className={`flex min-h-screen flex-col bg-[#f5f8f7] pb-[calc(6rem+env(safe-area-inset-bottom))] ${listaNoCelular ? 'max-md:bg-white max-md:pb-0' : ''}`}
    >
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-3">Pular para o conteúdo</a>
      <header className={`sticky top-0 z-40 border-b border-gray-200 bg-white ${foraDaListaNoCelular}`}>
        <div className="mx-auto max-w-5xl px-4">
          <div className="flex min-h-16 items-center gap-2 py-2">
            <Link to="/" aria-label="página inicial" className="shrink-0">
              <BrandLogo brand="mercavel" size={32} theme="light" />
            </Link>

            <div className="hidden min-w-0 flex-1 md:block">
              <CampoBusca />
            </div>

            <div className="ml-auto flex items-center gap-2 md:ml-0">
              <Link
                to={HREF_BOTAO_LISTA_TOPO}
                className="inline-flex h-12 items-center gap-2 whitespace-nowrap rounded-2xl bg-mavi-primario px-4 text-base font-semibold text-white hover:brightness-95"
              >
                <IconeLista className="h-5 w-5 shrink-0" />
                {rotuloBotaoListaTopo(pendentes.length)}
              </Link>
              <BotaoDoMenu />
            </div>
          </div>

          <div className="pb-2 md:hidden">
            <CampoBusca />
          </div>

          <nav className="hidden flex-wrap items-center gap-0.5 pb-2 md:flex">
            {LINKS_DO_SITE.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  'inline-flex min-h-[44px] items-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 text-sm ' +
                  (isActive ? 'bg-marca-50 font-semibold text-marca-700' : 'text-gray-600 hover:bg-gray-100')
                }
              >
                {/* uma cor só: verde e amarelo somem no cabeçalho branco */}
                {l.marca && <BrandSymbol brand={l.marca} size={16} mono />}
                {l.texto}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main
        id="conteudo"
        className={`mx-auto w-full max-w-5xl flex-1 px-4 py-6 ${listaNoCelular ? 'max-md:p-0' : ''}`}
      >
        {children}
      </main>

      <footer className={`border-t border-gray-200 bg-white py-6 ${foraDaListaNoCelular}`}>
        <div className="mx-auto max-w-5xl px-4 text-xs text-gray-500">
          <BrandLogo brand="mercavel" size={30} theme="light" />
          <p className="mt-2">
            Comparador de preços de Cascavel/PR: supermercados, combustíveis e remédios. Os preços de
            supermercado são coletados automaticamente nos sites dos mercados: são preços de e-commerce,
            não da loja física. Quando o preço de clube vem do encarte da loja física, o produto avisa.
          </p>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            <a href={LINK_AVISAR_ERRO} className="font-semibold underline hover:text-gray-700">
              Avisar um erro
            </a>
            <Link to="/privacidade" className="underline hover:text-gray-700">
              Privacidade
            </Link>
            <Link to="/creditos" className="underline hover:text-gray-700">
              Créditos das imagens
            </Link>
          </p>
        </div>
      </footer>
    </div>
  )
}
