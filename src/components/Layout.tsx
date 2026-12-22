'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { Link, NavLink, useNavigate } from '../navegacao'
import type { FormEvent, ReactNode } from 'react'
import { situacaoDoPreco, useAcompanhados } from '../acompanhados'
import { useCesta } from '../context/BasketContext'
import { acharProduto, carregarDados, dadosProntos } from '../data'
import { LINK_AVISAR_ERRO } from '../contato'
import BrandLogo from './brand/BrandLogo'
import BrandSymbol from './brand/BrandSymbol'
import type { Brand } from './brand/brand-config'
import { caminhoDaBusca, precosDoProduto } from '../utils'

function CampoBusca({ largo, aoBuscar }: { largo?: boolean; aoBuscar?: () => void }) {
  const [texto, setTexto] = useState('')
  const navigate = useNavigate()

  function enviar(e: FormEvent) {
    e.preventDefault()
    if (!texto.trim()) return
    navigate(caminhoDaBusca(texto))
    setTexto('')
    aoBuscar?.()
  }

  return (
    <form onSubmit={enviar}>
      <input
        type="search"
        aria-label="buscar produto, remédio ou combustível"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="buscar em tudo..."
        className={(largo ? 'w-full' : 'w-32 2xl:w-44') + ' rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-marca-700 focus:ring-2 focus:ring-marca-300'}
      />
    </form>
  )
}

const links: { to: string; texto: string; marca?: Brand }[] = [
  { to: '/supermercados', texto: 'Mercavel', marca: 'mercavel' },
  { to: '/bomba', texto: 'Bombavel', marca: 'bombavel' },
  { to: '/medivel', texto: 'Medivel', marca: 'medivel' },
  { to: '/categorias', texto: 'Categorias' },
  { to: '/mercados', texto: 'Empresas' },
  { to: '/quedas', texto: 'Baixou' },
  { to: '/clubes', texto: 'Clubes' },
  { to: '/dashboard', texto: 'Dashboard' },
  { to: '/precificacao', texto: 'Precificação' },
  { to: '/contribuir', texto: 'Contribuir' },
]

// Quem acompanha algum preço vê no topo quantos chegaram lá. A base só é baixada pra quem tem lista,
// e depois que a página terminou de abrir.
function AvisoDeQueda() {
  const lista = useAcompanhados()
  const [pronto, setPronto] = useState(dadosProntos)
  const temLista = lista.length > 0

  useEffect(() => {
    if (pronto || !temLista) return
    let ativo = true
    const espera = setTimeout(() => {
      // sem conexão o número só não aparece; a lista continua no link
      carregarDados().then(() => ativo && setPronto(true), () => {})
    }, 1500)
    return () => {
      ativo = false
      clearTimeout(espera)
    }
  }, [pronto, temLista])

  if (!temLista) return null
  const baixaram = pronto
    ? lista.filter((i) => {
        const produto = acharProduto(i.productId)
        return situacaoDoPreco(i, (produto && precosDoProduto(produto.id)[0]?.price) ?? null) === 'baixou'
      }).length
    : 0
  return (
    <Link
      to="/acompanhando"
      aria-label={`preços que você acompanha${baixaram > 0 ? `: ${baixaram} no preço` : ''}`}
      className={
        'whitespace-nowrap rounded-full border px-3 py-2.5 text-sm font-semibold ' +
        (baixaram > 0 ? 'border-amber-400 bg-amber-100 text-amber-900' : 'border-gray-300 text-gray-700 hover:border-marca-500')
      }
    >
      {baixaram > 0 ? `${baixaram} no preço` : 'De olho'}
    </Link>
  )
}

export default function Layout({ children }: { children: ReactNode }) {
  const [menuAberto, setMenuAberto] = useState(false)
  const { qtdItens } = useCesta()

  // a home (portal) tem topo, fundo e rodapé próprios, em tema escuro: aqui não entra o cabeçalho claro
  if (usePathname() === '/') return <>{children}</>

  return (
    <div className="flex min-h-screen flex-col bg-[#f5f8f7]">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-white focus:p-3">Pular para o conteúdo</a>
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 2xl:max-w-[90rem]">
          <Link to="/" aria-label="página inicial" className="shrink-0">
            <BrandLogo brand="mercavel" size={32} theme="light" />
          </Link>

          <nav className="ml-1 hidden items-center xl:flex 2xl:gap-1">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  'inline-flex items-center gap-1 rounded-lg px-1.5 py-2.5 text-[13px] 2xl:px-2 2xl:text-sm ' +
                  (isActive ? 'bg-marca-50 font-semibold text-marca-700' : 'text-gray-600 hover:bg-gray-100')
                }
              >
                {/* uma cor só: verde e amarelo somem no cabeçalho branco */}
                {l.marca && <BrandSymbol brand={l.marca} size={16} mono />}
                {l.texto}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden xl:block">
              <CampoBusca />
            </div>
            <AvisoDeQueda />
            <Link to="/cesta" className="whitespace-nowrap rounded-full bg-marca-700 px-3 py-2.5 text-sm font-semibold text-white hover:bg-marca-800">
              Cesta ({qtdItens})
            </Link>
            <button
              type="button"
              aria-label={menuAberto ? 'fechar menu' : 'abrir menu'}
              aria-expanded={menuAberto}
              className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm xl:hidden"
              onClick={() => setMenuAberto(!menuAberto)}
            >
              ☰
            </button>
          </div>
        </div>

        {menuAberto && (
          <nav className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-gray-200 px-4 py-2 xl:hidden">
            <div className="pb-2">
              <CampoBusca largo aoBuscar={() => setMenuAberto(false)} />
            </div>
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setMenuAberto(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700"
              >
                {l.marca && <BrandSymbol brand={l.marca} size={18} mono />}
                {l.texto}
              </Link>
            ))}
          </nav>
        )}
      </header>

      <main id="conteudo" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        {children}
      </main>

      <footer className="border-t border-gray-200 bg-white py-6">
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
