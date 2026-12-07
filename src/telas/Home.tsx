'use client'

import { useState } from 'react'
import { Link, useNavigate } from '../navegacao'
import type { FormEvent } from 'react'
import { categories, markets } from '../data'
import type { ResumoHome } from '../resumo-home'
import MarketLogo from '../components/MarketLogo'
import ProductCard from '../components/ProductCard'
import FotoCategoria from '../components/FotoCategoria'
import EscanearCodigo from '../components/EscanearCodigo'
import { brl, caminhoDaBusca } from '../utils'
import { VERTICAIS } from '../verticais'
import { ICONES, IconeNovidades, NomeVertical } from '../components/LogosVerticais'

// a home não baixa a base de preços: os números, médias e destaques vêm do resumo calculado no build
// pelo servidor (src/app/page.tsx com src/resumo-home.ts). A base só é baixada quando a pessoa abre outra página
export default function Home({ resumo }: { resumo: ResumoHome }) {
  const { destaques } = resumo
  const navigate = useNavigate()
  const [busca, setBusca] = useState('')

  function procurar(e: FormEvent) {
    e.preventDefault()
    if (busca.trim()) {
      navigate(caminhoDaBusca(busca))
    }
  }

  // média de preço por categoria (pra colocar no gráfico de barras)
  const medias = resumo.medias.flatMap(({ categoryId, media }) => {
    const cat = categories.find((c) => c.id === categoryId)
    return cat ? [{ cat, media }] : []
  })
  const maiorMedia = medias[0]?.media ?? 1
  const idsComPrecos = new Set(resumo.mercadosComPrecos)
  const mercadosComPrecos = markets.filter((m) => idsComPrecos.has(m.id))

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-tinta-900 px-6 py-10 text-white sm:px-10 sm:py-14">
        <p className="text-xs font-semibold uppercase tracking-wider text-marca-300">
          protótipo · preços coletados nos sites dos mercados · Cascavel/PR
        </p>
        <h1 className="mt-3 max-w-2xl text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Onde sua compra custa menos em Cascavel
        </h1>
        <p className="mt-3 max-w-xl text-pretty text-base text-gray-300">
          Pesquise um produto e veja o preço em cada mercado, com a data da coleta.
        </p>
        <form onSubmit={procurar} role="search" className="mt-6 flex max-w-xl gap-2">
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            aria-label="Buscar produto"
            placeholder="ex: arroz, leite, detergente..."
            className="min-w-0 flex-1 rounded-xl border-0 px-4 py-3 text-base text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-marca-300"
          />
          <button type="submit" className="rounded-xl bg-marca-500 px-6 py-3 text-base font-semibold text-tinta-900 hover:bg-marca-400">
            Buscar
          </button>
        </form>
        <div className="mt-3">
          <EscanearCodigo variante="hero" />
        </div>
        <p className="mt-4 text-xs text-gray-500">
          {markets.length} mercados · {mercadosComPrecos.length} com preços · {resumo.totalProdutos} produtos ·{' '}
          {resumo.totalPrecos} preços coletados
        </p>
        <Link
          to="/bomba"
          className="mt-6 flex items-center gap-3 rounded-2xl border border-green-400/70 bg-green-500/10 p-3 transition hover:bg-green-500/20 sm:gap-4 sm:p-4"
        >
          <IconeNovidades className="h-10 w-10 shrink-0 sm:h-14 sm:w-14" />
          <span className="min-w-0 flex-1">
            <span className="inline-block rounded-full bg-green-500 px-2.5 py-0.5 text-xs font-semibold text-tinta-900">
              Novidades
            </span>
            <span className="mt-1 block text-base font-bold sm:text-lg">
              Agora também com <span className="text-green-400">BombaVel</span> e{' '}
              <span className="text-blue-400">Medivel</span>!
            </span>
            <span className="block text-xs text-gray-300 sm:text-sm">
              Acompanhe os preços de combustíveis e medicamentos em Cascavel.
            </span>
          </span>
          <span aria-hidden="true" className="border-l border-white/15 pl-3 text-xl sm:pl-4">→</span>
        </Link>
      </section>

      <p className="rounded-lg bg-amber-50 px-4 py-2 text-xs text-amber-700">
        os preços são coletados automaticamente nos sites dos mercados. nem todo produto tem preço
        em todo mercado, porque depende do que cada loja vende online.
      </p>

      <section aria-labelledby="verticais-titulo">
        <h2 id="verticais-titulo" className="sr-only">
          Compare preços em Cascavel
        </h2>
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {VERTICAIS.map((v) => {
            const Icone = ICONES[v.id]
            return (
              <Link
                key={v.id}
                to={v.rota}
                className="flex flex-col rounded-2xl bg-tinta-900 p-3 text-center text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5"
              >
                <Icone className="mx-auto h-9 w-9 sm:h-12 sm:w-12" />
                <NomeVertical id={v.id} className="mt-2 text-base font-extrabold tracking-tight sm:text-xl" />
                <span className="mt-1 flex-1 text-xs text-gray-300 sm:text-sm">{v.chamada}</span>
                <span className="mt-3 border-t border-white/15 pt-2 text-xs font-semibold sm:text-sm">Acessar →</span>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-marca-200 bg-marca-50 p-5">
        <div>
          <h2 className="text-base font-bold text-gray-900">Está no mercado agora?</h2>
          <p className="mt-0.5 text-sm text-gray-600">
            Fotografe a etiqueta e ajude a manter o preço de loja física certo. É só uma demonstração por enquanto.
          </p>
        </div>
        <Link
          to="/contribuir"
          className="rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-marca-700"
        >
          enviar um preço
        </Link>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-gray-900">Categorias</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {categories.slice(0, 8).map((cat) => {
            const qtd = resumo.produtosPorCategoria[cat.id] ?? 0
            return (
              <Link
                key={cat.id}
                to={`/categoria/${cat.slug}`}
                className="flex items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-marca-300 hover:shadow-md"
              >
                <FotoCategoria imageUrl={resumo.fotoPorCategoria[cat.id]} categoriaId={cat.id} />
                <div>
                  <p className="text-sm font-semibold text-gray-800">{cat.name}</p>
                  <p className="text-xs text-gray-500">{qtd} produtos</p>
                </div>
              </Link>
            )
          })}
        </div>
        <Link to="/categorias" className="mt-2 inline-block text-sm font-semibold text-marca-700 hover:underline">
          ver todas as categorias →
        </Link>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-gray-900">Produtos em destaque</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {destaques.map(({ produto, precos }) => (
            <ProductCard key={produto.id} produto={produto} precos={precos} />
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-gray-900">Supermercados monitorados</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {markets.map((m) => (
            <Link
              key={m.id}
              to={`/mercado/${m.slug}`}
              className="rounded-xl border border-gray-200 bg-white p-4 hover:border-marca-400"
            >
              <div className="flex items-center gap-2.5">
                <MarketLogo mercado={m} tamanho="md" />
                <p className="text-sm font-semibold text-gray-800">{m.name}</p>
              </div>
              <p className="text-xs text-gray-500">
                {m.city}/{m.state} · {m.onlineShoppingAvailable ? 'tem site próprio' : 'só loja física'}
              </p>
              {!idsComPrecos.has(m.id) && (
                <p className="mt-1 text-[11px] font-semibold text-amber-600">preços ainda não coletados</p>
              )}
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-gray-900">Preço médio por categoria</h2>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          {medias.slice(0, 6).map(({ cat, media }) => (
            <div key={cat.id} className="py-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-700">{cat.name}</span>
                <span className="font-semibold text-gray-800">{brl(media ?? 0)}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-gray-100">
                <div
                  className="h-2 rounded-full bg-marca-500"
                  style={{ width: `${Math.max(2, Math.round(((media ?? 0) / maiorMedia) * 100))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
