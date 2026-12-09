'use client'

import { useState } from 'react'
import { Link } from '../navegacao'
import { AbasVerticais, SecaoVertical } from '../components/AbasVerticais'
import type { Aba } from '../components/AbasVerticais'
import ComDados from '../components/ComDados'
import { categories, mercadosComPrecos, prices, products } from '../data'
import type { ResumoFarmacias, ResumoPostos } from '../resumo-verticais'
import type { Product } from '../types'
import { brl, dataHora, dia, mediaValores, precosDoProduto } from '../utils'
import { BOMBAVEL, MEDIVEL, MERCAVEL } from '../verticais'
import { FaixaDasVerticais } from '../components/FotosDaPagina'

function Cartao({ rotulo, valor, destaque = false }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className={'rounded-xl border p-4 ' + (destaque ? 'border-amber-200 bg-amber-50' : 'border-gray-200 bg-white')}>
      <p className={'text-[11px] font-semibold uppercase ' + (destaque ? 'text-amber-600' : 'text-gray-400')}>{rotulo}</p>
      <p className={'text-2xl font-bold ' + (destaque ? 'text-amber-700' : 'text-gray-900')}>{valor}</p>
    </div>
  )
}

function DashboardSupermercados() {
  let ultimaColeta = ''
  for (const p of prices) {
    if (p.collectedAt > ultimaColeta) ultimaColeta = p.collectedAt
  }

  // produto com a maior diferença de preço entre mercados
  let maiorDif: { produto: Product; dif: number } | null = null
  for (const p of products) {
    const precos = precosDoProduto(p.id)
    if (precos.length < 2) continue
    const dif = precos[precos.length - 1].price - precos[0].price
    if (!maiorDif || dif > maiorDif.dif) {
      maiorDif = { produto: p, dif }
    }
  }

  // média de preço por categoria
  const medias = categories
    .map((cat) => {
      const ids = new Set(products.filter((p) => p.categoryId === cat.id).map((p) => p.id))
      const valores = prices
        .filter((pr) => ids.has(pr.productId) && pr.availability === 'IN_STOCK')
        .map((pr) => pr.price)
      return { cat, media: mediaValores(valores) }
    })
    .filter((m) => m.media !== null)
    .sort((a, b) => (b.media ?? 0) - (a.media ?? 0))
  const maiorMedia = medias[0]?.media ?? 1

  // quantos produtos cada mercado tem
  const porMercado = mercadosComPrecos
    .map((m) => ({
      m,
      qtd: new Set(prices.filter((p) => p.marketId === m.id).map((p) => p.productId)).size,
    }))
    .sort((a, b) => b.qtd - a.qtd)
  const maiorQtd = porMercado[0]?.qtd ?? 1

  const online = prices.filter((p) => p.priceType === 'ONLINE').length
  const fisica = prices.filter((p) => p.priceType === 'PHYSICAL').length
  const outros = prices.length - online - fisica

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-gray-400">mercados</p>
          <p className="text-2xl font-bold text-gray-900">{mercadosComPrecos.length}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-gray-400">produtos</p>
          <p className="text-2xl font-bold text-gray-900">{products.length}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-gray-400">categorias</p>
          <p className="text-2xl font-bold text-gray-900">{categories.length}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-gray-400">preços</p>
          <p className="text-2xl font-bold text-gray-900">{prices.length}</p>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4">
          <p className="text-[11px] font-semibold uppercase text-gray-400">coleta</p>
          <p className="text-sm font-bold text-gray-800">{dataHora(ultimaColeta)}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-[11px] font-semibold uppercase text-amber-600">maior diferença</p>
          <p className="text-xl font-bold text-amber-700">{maiorDif ? brl(maiorDif.dif) : '—'}</p>
        </div>
      </div>

      {maiorDif && (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-gray-400">maior diferença encontrada</p>
          <p className="mt-1 text-sm text-gray-600">
            <Link to={`/produto/${maiorDif.produto.id}`} className="font-bold text-gray-900 hover:text-marca-700">
              {maiorDif.produto.name}
            </Link>{' '}
            tem {brl(maiorDif.dif)} de diferença entre o mercado mais barato e o mais caro
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-bold text-gray-900">Preço médio por categoria</h2>
          <div className="mt-2">
            {medias.slice(0, 8).map(({ cat, media }) => (
              <div key={cat.id} className="py-1.5">
                <div className="flex justify-between text-sm">
                  <Link to={`/categoria/${cat.slug}`} className="text-gray-700 hover:text-marca-700">
                    {cat.name}
                  </Link>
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
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="text-sm font-bold text-gray-900">Produtos por mercado</h2>
          <div className="mt-2">
            {porMercado.map(({ m, qtd }) => (
              <div key={m.id} className="py-1.5">
                <div className="flex justify-between text-sm">
                  <Link to={`/mercado/${m.slug}`} className="text-gray-700 hover:text-marca-700">
                    {m.name}
                  </Link>
                  <span className="font-semibold text-gray-800">{qtd}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-gray-100">
                  <div
                    className="h-2 rounded-full bg-marca-500"
                    style={{ width: `${Math.max(2, Math.round((qtd / maiorQtd) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="text-sm font-bold text-gray-900">De onde vêm os preços</h2>
        <div className="mt-3 space-y-2 text-sm">
          <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2">
            <span className="text-gray-700">online (site do mercado)</span>
            <span className="font-semibold text-gray-800">{online}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2">
            <span className="text-gray-700">loja física</span>
            <span className="font-semibold text-gray-800">{fisica}</span>
          </div>
          {outros > 0 && (
            <div className="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2">
              <span className="text-gray-700">outros tipos (app, clube, promoção...)</span>
              <span className="font-semibold text-gray-800">{outros}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function DashboardCombustiveis({ postos }: { postos: ResumoPostos }) {
  const gasolina = postos.combustiveis.find((c) => c.combustivel.toLowerCase() === 'gasolina comum')
  if (postos.combustiveis.length === 0) return <p className="text-sm text-gray-500">sem preços de combustível por enquanto.</p>
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Cartao rotulo="postos" valor={String(postos.totalPostos)} />
        <Cartao rotulo="preços vigentes" valor={String(postos.precosVigentes)} />
        <Cartao rotulo="coleta da ANP" valor={dia(postos.ultimaColeta)} />
        <Cartao
          rotulo="diferença na gasolina"
          valor={gasolina ? brl(gasolina.maior - gasolina.menor) : '—'}
          destaque
        />
      </div>
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h3 className="text-sm font-bold text-gray-900">Preço por combustível</h3>
        <table className="mt-2 w-full text-left text-sm">
          <thead>
            <tr className="text-xs uppercase text-gray-400">
              <th className="py-1.5 font-semibold">combustível</th>
              <th className="py-1.5 font-semibold">menor</th>
              <th className="py-1.5 font-semibold">média</th>
              <th className="hidden py-1.5 font-semibold sm:table-cell">maior</th>
              <th className="py-1.5 font-semibold">postos</th>
            </tr>
          </thead>
          <tbody>
            {postos.combustiveis.map((c) => (
              <tr key={c.combustivel} className="border-t border-gray-100">
                <td className="py-2 text-gray-800">
                  {c.combustivel}
                  <span className="block text-[11px] text-gray-400">por {c.unidade}</span>
                </td>
                <td className="py-2 font-semibold text-bomba-700">{brl(c.menor)}</td>
                <td className="py-2 text-gray-700">{brl(c.media)}</td>
                <td className="hidden py-2 text-gray-700 sm:table-cell">{brl(c.maior)}</td>
                <td className="py-2 text-gray-700">{c.postos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function DashboardFarmacias({ farmacias }: { farmacias: ResumoFarmacias }) {
  if (farmacias.precos === 0) return <p className="text-sm text-gray-500">sem preços de farmácia por enquanto.</p>
  const maiorQtd = farmacias.farmacias[0]?.precos ?? 1
  const dif = farmacias.maiorDiferenca
  const maiorCategoria = Math.max(1, ...farmacias.categorias.map((c) => c.produtos))
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Cartao rotulo="redes" valor={String(farmacias.farmacias.length)} />
        <Cartao rotulo="produtos" valor={farmacias.produtos.toLocaleString('pt-BR')} />
        <Cartao rotulo="preços" valor={farmacias.precos.toLocaleString('pt-BR')} />
        <Cartao rotulo="em 2+ redes" valor={farmacias.emMaisDeUma.toLocaleString('pt-BR')} />
        <Cartao rotulo="maior diferença" valor={dif ? brl(dif.diferenca) : '—'} destaque />
      </div>
      {dif && (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-gray-400">maior diferença encontrada</p>
          <p className="mt-1 text-sm text-gray-600">
            <Link to={`/medivel?q=${encodeURIComponent(dif.nome)}`} className="font-bold text-gray-900 hover:text-farma-700">
              {dif.nome}
            </Link>{' '}
            custa {brl(dif.barata.preco)} na {dif.barata.farmacia} e {brl(dif.cara.preco)} na {dif.cara.farmacia}
            : {brl(dif.diferenca)} de diferença
          </p>
        </div>
      )}
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h3 className="text-sm font-bold text-gray-900">Produtos por categoria</h3>
        <div className="mt-2">
          {farmacias.categorias.map((c) => (
            <div key={c.id} className="py-1.5">
              <div className="flex justify-between text-sm">
                <Link to={`/medivel?categoria=${c.id}`} className="text-gray-700 hover:text-farma-700">
                  {c.nome}
                </Link>
                <span className="font-semibold text-gray-800">{c.produtos.toLocaleString('pt-BR')}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-gray-100">
                <div
                  className="h-2 rounded-full bg-farma-500"
                  style={{ width: `${Math.max(2, Math.round((c.produtos / maiorCategoria) * 100))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-400">separação automática pelo nome e pela marca do produto</p>
      </div>
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h3 className="text-sm font-bold text-gray-900">Preços coletados por rede</h3>
        <div className="mt-2">
          {farmacias.farmacias.map((f) => (
            <div key={f.farmacia} className="py-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-gray-700">{f.farmacia}</span>
                <span className="font-semibold text-gray-800">{f.precos.toLocaleString('pt-BR')}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-gray-100">
                <div
                  className="h-2 rounded-full bg-farma-500"
                  style={{ width: `${Math.max(2, Math.round((f.precos / maiorQtd) * 100))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-400">última coleta: {dia(farmacias.ultimaColeta)}</p>
      </div>
    </div>
  )
}

export default function Dashboard({ postos, farmacias }: { postos: ResumoPostos; farmacias: ResumoFarmacias }) {
  const [aba, setAba] = useState<Aba>('todos')
  const mostra = (id: Aba) => aba === 'todos' || aba === id
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500">
          números gerais dos preços: sites dos mercados e das farmácias, e a pesquisa semanal da ANP nos postos
        </p>
      </div>
      <FaixaDasVerticais />
      <AbasVerticais aba={aba} aoEscolher={setAba} />

      {mostra('mercavel') && (
        <SecaoVertical vertical={MERCAVEL} titulo="Supermercados">
          <ComDados>
            <DashboardSupermercados />
          </ComDados>
        </SecaoVertical>
      )}
      {mostra('bombavel') && (
        <SecaoVertical vertical={BOMBAVEL} titulo="Combustíveis">
          <DashboardCombustiveis postos={postos} />
        </SecaoVertical>
      )}
      {mostra('medivel') && (
        <SecaoVertical vertical={MEDIVEL} titulo="Remédios e farmácia">
          <DashboardFarmacias farmacias={farmacias} />
        </SecaoVertical>
      )}
    </div>
  )
}
