'use client'

import { useState } from 'react'
import { Link } from '../../navegacao'
import { useCesta } from '../../context/BasketContext'
import { IconeCesta, IconeFechar, IconeMenu, IconePerfil, MarcaMercavel } from './Icones'

// links do topo da home; o primeiro é a própria home (página atual)
const LINKS = [
  { to: '/', texto: 'Mercavel', atual: true },
  { to: '/bomba', texto: 'BombaVel' },
  { to: '/medivel', texto: 'Medivel' },
  { to: '/mercados', texto: 'Mercados' },
  { to: '/dashboard', texto: 'Dashboard' },
  { to: '/contribuir', texto: 'Contribuir' },
]

const linkBase = 'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors'

export default function BarraDoPortal({ atualizado }: { atualizado: string | null }) {
  const [aberto, setAberto] = useState(false)
  const { qtdItens } = useCesta()

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0b1114]/70 backdrop-blur-md">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:text-slate-900"
      >
        Pular para o conteúdo
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <Link to="/" aria-label="MERCAVEL, página inicial" className="flex items-center gap-2.5">
          <MarcaMercavel className="h-8 w-8" />
          <span className="text-base font-bold tracking-tight text-white">MERCAVEL</span>
        </Link>
        <span className="ml-1 hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-sm text-slate-200 min-[1700px]:inline-flex">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Cascavel, PR{atualizado ? ` • atualizado ${atualizado}` : ''}
        </span>

        <nav aria-label="Principal" className="mx-auto hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              aria-current={l.atual ? 'page' : undefined}
              className={linkBase + (l.atual ? ' bg-white/10 text-white' : ' text-slate-200 hover:bg-white/5 hover:text-white')}
            >
              {l.texto}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link
            to="/cesta"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-[#04231a] hover:bg-emerald-400"
          >
            <IconeCesta className="h-4 w-4" />
            Cesta ({qtdItens})
          </Link>
          <Link
            to="/contribuicoes"
            aria-label="Meus envios"
            title="Meus envios"
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-200 hover:bg-white/10 hover:text-white sm:inline-flex"
          >
            <IconePerfil className="h-5 w-5" />
          </Link>
          <button
            type="button"
            aria-label={aberto ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={aberto}
            onClick={() => setAberto(!aberto)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-slate-200 hover:bg-white/10 lg:hidden"
          >
            {aberto ? <IconeFechar className="h-5 w-5" /> : <IconeMenu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {aberto && (
        <nav aria-label="Menu" className="border-t border-white/10 bg-[#0b1114]/95 px-4 py-2 lg:hidden">
          {[...LINKS, { to: '/contribuicoes', texto: 'Meus envios' }].map((l) => (
            <Link
              key={l.to}
              to={l.to}
              onClick={() => setAberto(false)}
              className="block rounded-lg px-3 py-2.5 text-sm text-slate-200 hover:bg-white/5"
            >
              {l.texto}
            </Link>
          ))}
        </nav>
      )}
    </header>
  )
}
