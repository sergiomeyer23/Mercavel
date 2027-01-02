'use client'

import { useState } from 'react'
import { usePathname } from 'next/navigation'
import { Link, NavLink, useNavigate } from '../navegacao'
import type { FormEvent, ReactNode } from 'react'
import { useListaAtual } from '../gondola/lista-atual'
import { HREF_BOTAO_LISTA_TOPO, rotuloBotaoListaTopo } from '../lista-unificada'
import { LINK_AVISAR_ERRO } from '../contato'
import { IconeLista } from './portal/Icones'
import BrandLogo from './brand/BrandLogo'
import BrandSymbol from './brand/BrandSymbol'
import { LINKS_DO_SITE } from '../links-do-site'
import { precarregarIndiceBusca } from '../prefetch-busca'
import { caminhoDaBusca } from '../utils'

function CampoBusca({ aoBuscar }: { aoBuscar?: () => void }) {
  const [texto, setTexto] = useState('')
  const navigate = useNavigate()

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (!texto.trim()) return
    precarregarIndiceBusca()
    navigate(caminhoDaBusca(texto))
    setTexto('')
    aoBuscar?.()
  }

  return (
    <form onSubmit={enviar} role="search" className="flex w-full min-w-0 items-center gap-1.5">
      <input
        type="search"
        aria-label="buscar produto, remédio ou combustível"
        value={texto}
        onFocus={precarregarIndiceBusca}
        onPointerDown={precarregarIndiceBusca}
        onChange={(e) => {
          precarregarIndiceBusca()
          setTexto(e.target.value)
        }}
        placeholder="buscar em tudo..."
        className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-marca-700 focus:ring-2 focus:ring-marca-300"
      />
      <button
        type="submit"
        aria-label="Buscar em tudo"
        className="min-h-[44px] shrink-0 rounded-lg bg-marca-500 px-3 text-sm font-bold text-tinta-900 hover:bg-marca-400"
      >
        Buscar
      </button>
    </form>
  )
}

const ROTA_LISTA = '/lista'

export default function Layout({ children }: { children: ReactNode }) {
  const [menuAberto, setMenuAberto] = useState(false)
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
              <button
                type="button"
                aria-label={menuAberto ? 'fechar menu' : 'abrir menu'}
                aria-expanded={menuAberto}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-gray-300 px-3 text-sm md:hidden"
                onClick={() => setMenuAberto(!menuAberto)}
              >
                ☰
              </button>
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

        {menuAberto && (
          <nav className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-gray-200 px-4 py-2 md:hidden">
            {LINKS_DO_SITE.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setMenuAberto(false)}
                className="flex min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700"
              >
                {l.marca && <BrandSymbol brand={l.marca} size={18} mono />}
                {l.texto}
              </Link>
            ))}
          </nav>
        )}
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
