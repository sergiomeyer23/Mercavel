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
import EspacoPatrocinado from '../components/EspacoPatrocinado'
import { brl, caminhoDaBusca } from '../utils'
import BrandSymbol from '../components/brand/BrandSymbol'
import { FundoCarrossel } from '../components/FotosDaPagina'

// a home não baixa a base de preços: os números, médias e destaques vêm do resumo calculado no build
// pelo servidor (src/app/page.tsx com src/resumo-home.ts). A base só é baixada quando a pessoa abre outra página
export default function Mercavel({ resumo }: { resumo: ResumoHome }) {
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
      <section className="relative isolate overflow-hidden rounded-3xl bg-tinta-900 px-4 pb-24 pt-32 text-white sm:px-10 sm:pb-16 sm:pt-14">
        <FundoCarrossel vertical="mercavel" />
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-marca-300">
          <BrandSymbol brand="mercavel" size={28} />
          Supermercados · Cascavel/PR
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
            placeholder="Ex. arroz"
            className="min-w-0 flex-1 rounded-xl border-0 px-4 py-3 text-base text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-marca-300"
          />
          <button type="submit" className="rounded-xl bg-marca-500 px-4 py-3 text-base font-semibold text-tinta-900 hover:bg-marca-400">
            Buscar
          </button>
        </form>
        <div className="mt-3">
          <EscanearCodigo variante="hero" />
        </div>
        <p className="mt-4 text-sm text-slate-200">
          {markets.length} mercados · {mercadosComPrecos.length} com preços · {resumo.totalProdutos.toLocaleString('pt-BR')} produtos ·{' '}
          {resumo.totalPrecos.toLocaleString('pt-BR')} preços coletados
        </p>
      </section>

      <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Preços dos sites dos mercados. Os valores e a disponibilidade podem mudar na loja física.
      </p>

      <EspacoPatrocinado lugar="supermercados" />

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-5">
        <div>
          <h2 className="text-base font-bold text-gray-900">Baixou de verdade</h2>
          <p className="mt-0.5 text-sm text-gray-600">
            O que ficou mais barato esta semana, sem a promoção que só desfaz um aumento.
          </p>
        </div>
        <Link
          to="/quedas"
          className="rounded-lg bg-tinta-900 px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90"
        >
          Ver as quedas
        </Link>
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
          className="rounded-lg bg-marca-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-marca-800"
        >
          Enviar um preço
        </Link>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-violet-50 p-5">
        <div>
          <h2 className="text-base font-bold text-gray-900">Tem cadastro no clube do mercado?</h2>
          <p className="mt-0.5 text-sm text-gray-600">Veja todos os preços de clube em um lugar só, separados por clube.</p>
        </div>
        <Link
          to="/clubes"
          className="rounded-lg bg-violet-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-800"
        >
          Ver preços de clube
        </Link>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold text-gray-900">Categorias</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {categories.slice(0, 8).map((cat) => {
            const qtd = resumo.produtosPorCategoria[cat.id] ?? 0
            return (
              <Link
                key={cat.id}
                to={`/categoria/${cat.slug}`}
                className="flex flex-col items-start gap-3 rounded-2xl border border-gray-200 bg-white p-3 sm:flex-row sm:items-center shadow-sm transition hover:-translate-y-0.5 hover:border-marca-300 hover:shadow-md"
              >
                <FotoCategoria imageUrl={resumo.fotoPorCategoria[cat.id]} categoriaId={cat.id} />
                <div>
                  <p className="break-words text-sm font-semibold text-gray-800">{cat.name}</p>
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
                <p className="break-words text-sm font-semibold text-gray-800">{m.name}</p>
              </div>
              <p className="text-xs text-gray-500">
                {m.city}/{m.state} · {m.onlineShoppingAvailable ? 'tem site próprio' : 'só loja física'}
              </p>
              {!idsComPrecos.has(m.id) && (
                <p className="mt-1 text-[11px] font-semibold text-amber-600">ainda sem preços aqui: fora das comparações</p>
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
