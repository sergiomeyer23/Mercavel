'use client'

import { useState } from 'react'
import { Link, useParams } from '../navegacao'
import Chip from '../components/Chip'
import MarketLogo from '../components/MarketLogo'
import { BotaoMais } from '../components/GradeProdutos'
import { categories, markets, prices, products } from '../data'
import NaoEncontrada from './NaoEncontrada'
import { brl, corDoPreco, dataHora, mediaValores, nomeDoPreco } from '../utils'
import { FaixaDeFoto } from '../components/FotosDaPagina'
import { FOTO_DO_MERCADO } from '../imagens'
import { clubeDoPreco, precoEfetivo } from '../calculos'
import { DetalheClube, FiltroClube, SeloClube } from '../components/PrecoClube'
import { useModoClube } from '../modo-clube'
import { slugDoClube } from '../clubes'

export default function Mercado() {
  const { slug } = useParams()
  const mercado = markets.find((m) => m.slug === slug)
  const [catFiltro, setCatFiltro] = useState('todas')
  const [limite, setLimite] = useState(48)
  const [modoDoSite, setModoClube] = useModoClube()
  const escolherCategoria = (id: string) => {
    setCatFiltro(id)
    setLimite(48)
  }

  if (!mercado) return <NaoEncontrada />

  const obs = prices.filter((p) => p.marketId === mercado.id)
  const idsProdutos = new Set(obs.map((o) => o.productId))
  const produtos = products.filter((p) => idsProdutos.has(p.id))

  let ultima = ''
  for (const o of obs) {
    if (o.collectedAt > ultima) ultima = o.collectedAt
  }

  // média de preço por categoria nesse mercado
  const porCategoria = categories
    .map((cat) => {
      const daCat = new Set(produtos.filter((p) => p.categoryId === cat.id).map((p) => p.id))
      const valores = obs
        .filter((o) => daCat.has(o.productId) && o.availability === 'IN_STOCK')
        .map((o) => o.price)
      return { cat, media: mediaValores(valores), qtd: daCat.size }
    })
    .filter((r) => r.qtd > 0)

  const obsPorProduto = new Map(obs.map((o) => [o.productId, o]))
  // mercado que não publica preço de clube não tem o que filtrar
  const nomeDoClube = obs.find((o) => o.club)?.club?.name
  const temClube = !!nomeDoClube
  const modoClube = temClube ? modoDoSite : 'todos'
  const produtosFiltrados = produtos.filter(
    (p) =>
      (catFiltro === 'todas' || p.categoryId === catFiltro) && (modoClube !== 'so-clube' || obsPorProduto.get(p.id)?.club),
  )
  const visiveis = produtosFiltrados.slice(0, limite)
  const restam = Math.max(0, produtosFiltrados.length - limite)

  return (
    <div className="space-y-6">
      <p className="text-xs text-gray-400">
        <Link to="/" className="hover:text-marca-700">início</Link>
        {' / '}
        <Link to="/mercados" className="hover:text-marca-700">empresas</Link>
        {' / '}
        <span className="text-gray-600">{mercado.name}</span>
      </p>

      {FOTO_DO_MERCADO[mercado.slug] && <FaixaDeFoto ids={[FOTO_DO_MERCADO[mercado.slug]]} />}

      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex items-center gap-3">
          <MarketLogo mercado={mercado} tamanho="lg" />
          <h1 className="text-xl font-bold text-gray-900">{mercado.name}</h1>
        </div>
        <p className="mt-1 text-sm text-gray-500">
          {mercado.city}/{mercado.state}
          {mercado.website && (
            <>
              {' · '}
              <a href={mercado.website} target="_blank" rel="noreferrer" className="font-semibold text-marca-700 hover:underline">
                site oficial ↗
              </a>
            </>
          )}
          {' · '}
          {obs.length === 0
            ? 'sem preços coletados ainda'
            : mercado.onlineShoppingAvailable
              ? 'coleta no site do mercado'
              : 'coleta na loja física'}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-gray-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-gray-400">produtos</p>
            <p className="text-lg font-bold text-gray-800">{produtos.length}</p>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-gray-400">preços coletados</p>
            <p className="text-lg font-bold text-gray-800">{obs.length}</p>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-gray-400">última coleta</p>
            <p className="text-sm font-bold text-gray-800">{ultima ? dataHora(ultima) : '—'}</p>
          </div>
        </div>
        {obs.length === 0 && (
          <p className="mt-4 rounded-lg bg-amber-50 px-4 py-2 text-xs text-amber-700">
            ainda não há preços coletados para este mercado. quando a coleta rodar, os produtos aparecem aqui.
          </p>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-lg font-bold text-gray-900">Categorias disponíveis</h2>
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full min-w-[440px] text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <th className="px-4 py-2.5">categoria</th>
                <th className="px-4 py-2.5">produtos</th>
                <th className="px-4 py-2.5">preço médio (sem clube)</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {porCategoria.map((r) => (
                <tr key={r.cat.id} className="border-b border-gray-50 last:border-0">
                  <td className="px-4 py-2.5 font-semibold text-gray-800">
                    <Link to={`/categoria/${r.cat.slug}`} className="hover:text-marca-700">
                      {r.cat.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-gray-600">{r.qtd}</td>
                  <td className="px-4 py-2.5 font-bold text-gray-900">{r.media !== null ? brl(r.media) : '—'}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button onClick={() => escolherCategoria(r.cat.id)} className="text-xs font-semibold text-marca-700 hover:underline">
                      filtrar ↓
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-gray-900">Produtos</h2>
          <div className="flex flex-wrap gap-1.5">
            <Chip onClick={() => escolherCategoria('todas')} ativo={catFiltro === 'todas'}>
              todas
            </Chip>
            {porCategoria.map((r) => (
              <Chip key={r.cat.id} onClick={() => escolherCategoria(r.cat.id)} ativo={catFiltro === r.cat.id}>
                {r.cat.name}
              </Chip>
            ))}
          </div>
        </div>

        {nomeDoClube && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <FiltroClube
              modo={modoClube}
              onMudar={(modo) => {
                setModoClube(modo)
                setLimite(48)
              }}
            />
            <Link to={`/clubes?clube=${slugDoClube(nomeDoClube)}`} className="text-sm font-semibold text-violet-700 hover:underline">
              ver as ofertas do {nomeDoClube} →
            </Link>
          </div>
        )}

        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <th className="px-4 py-2.5">produto</th>
                <th className="px-4 py-2.5">categoria</th>
                <th className="px-4 py-2.5">categoria no mercado</th>
                <th className="px-4 py-2.5">preço</th>
                <th className="px-4 py-2.5">tipo</th>
                <th className="px-4 py-2.5">coletado</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((p) => {
                const o = obsPorProduto.get(p.id)
                if (!o) return null
                const cat = categories.find((c) => c.id === p.categoryId)
                const clube = clubeDoPreco(o, modoClube)
                const tipo = clube ? 'CLUB' : o.priceType
                return (
                  <tr key={p.id} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-2.5">
                      <Link to={`/produto/${p.id}`} className="font-semibold text-gray-800 hover:text-marca-700">
                        {p.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 text-gray-600">{cat?.name}</td>
                    <td className="px-4 py-2.5 text-gray-400">{o.marketOriginalCategory ?? '—'}</td>
                    <td className="px-4 py-2.5 font-bold text-gray-900">
                      {brl(precoEfetivo(o, modoClube))} {clube && <SeloClube clube={clube} />}
                      {clube && <DetalheClube clube={clube} normal={o.price} />}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${corDoPreco(tipo)}`}>
                        {nomeDoPreco(tipo)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-gray-500">{dataHora(o.collectedAt)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <BotaoMais restam={restam} onClick={() => setLimite((l) => l + 48)} />
        <p className="mt-2 text-xs text-gray-400">preços coletados no site do mercado · e-commerce, não loja física, salvo preço de clube marcado como encarte</p>
      </div>
    </div>
  )
}
