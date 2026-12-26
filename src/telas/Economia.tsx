'use client'

import { useState } from 'react'
import { Link } from '../navegacao'
import { AbasVerticais, SecaoVertical } from '../components/AbasVerticais'
import type { Aba } from '../components/AbasVerticais'
import ComDados from '../components/ComDados'
import AddToBasket from '../components/AddToBasket'
import { markets, mercadosComPrecos, prices, products } from '../data'
import type { ResumoFarmacias, ResumoPostos } from '../resumo-verticais'
import { brl, dataHora, dia, precosDoProduto } from '../utils'
import { BOMBAVEL, MEDIVEL, MERCAVEL } from '../verticais'
import { FaixaDasVerticais } from '../components/FotosDaPagina'

function nomeMercado(id: string) {
  const m = markets.find((x) => x.id === id)
  return m?.shortName ?? m?.name ?? id
}

// maiores diferenças de preço entre mercados: é onde comparar mais economiza
function MaioresDiferencas() {
  let ultimaColeta = ''
  for (const p of prices) {
    if (p.collectedAt > ultimaColeta) ultimaColeta = p.collectedAt
  }

  const ranking = products
    .map((produto) => {
      const lista = precosDoProduto(produto.id)
      if (lista.length < 2) return null
      const barato = lista[0]
      const caro = lista[lista.length - 1]
      return { produto, barato, caro, dif: caro.price - barato.price }
    })
    .filter((r): r is NonNullable<typeof r> => r !== null && r.dif > 0)
    .sort((a, b) => b.dif - a.dif)
    .slice(0, 10)

  if (ranking.length === 0) return <p className="text-sm text-gray-500">sem preços comparáveis por enquanto.</p>

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        Comparando {mercadosComPrecos.length} mercados de Cascavel. Preços coletados em {dataHora(ultimaColeta)}; os
        valores podem mudar, confirme na loja antes de comprar.
      </p>
      <div className="space-y-3">
        {ranking.map(({ produto, barato, caro, dif }, i) => (
          <div key={produto.id} className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <Link to={`/produto/${produto.id}`} className="min-w-0 font-bold text-gray-900 hover:text-marca-700">
                <span className="mr-2 text-marca-600">{i + 1}.</span>
                {produto.name}
              </Link>
              <span className="shrink-0 rounded-full bg-marca-50 px-2.5 py-1 text-sm font-bold text-marca-700">
                {brl(dif)} de diferença
              </span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="font-semibold text-marca-700">
                {brl(barato.price)} no {nomeMercado(barato.marketId)}
              </span>
              <span className="text-gray-500">
                {brl(caro.price)} no {nomeMercado(caro.marketId)}
              </span>
              <span className="ml-auto">
                <AddToBasket productId={produto.id} />
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-marca-200 bg-marca-50 p-5">
        <h2 className="text-sm font-bold text-gray-900">E a sua lista inteira?</h2>
        <p className="mt-1 text-sm text-gray-600">
          Monte sua lista com o que você vai comprar e o Mercavel mostra em qual mercado ela sai mais barata, item por
          item.
        </p>
        <Link
          to="/lista"
          className="mt-3 inline-block rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700"
        >
          Montar minha lista
        </Link>
      </div>
    </div>
  )
}

function EconomiaCombustiveis({ postos }: { postos: ResumoPostos }) {
  if (postos.combustiveis.length === 0)
    return <p className="text-sm text-gray-500">sem preços de combustível por enquanto.</p>
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        Pesquisa semanal da ANP em {postos.totalPostos} postos, coleta de {dia(postos.ultimaColeta)}. Encher o tanque
        no posto certo faz diferença:
      </p>
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-xs uppercase text-gray-400">
              <th className="py-1.5 font-semibold">combustível</th>
              <th className="py-1.5 font-semibold">menor</th>
              <th className="hidden py-1.5 font-semibold sm:table-cell">maior</th>
              <th className="py-1.5 font-semibold">diferença</th>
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
                <td className="hidden py-2 text-gray-700 sm:table-cell">{brl(c.maior)}</td>
                <td className="py-2 font-semibold text-gray-900">{brl(c.maior - c.menor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Link
        to="/bombavel"
        className="inline-block rounded-lg bg-bomba-600 px-4 py-2 text-sm font-semibold text-white hover:bg-bomba-700"
      >
        Ver postos e preços
      </Link>
    </div>
  )
}

function EconomiaFarmacias({ farmacias }: { farmacias: ResumoFarmacias }) {
  if (farmacias.precos === 0) return <p className="text-sm text-gray-500">sem preços de farmácia por enquanto.</p>
  const dif = farmacias.maiorDiferenca
  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-600">
        Preços de {farmacias.farmacias.length} redes de farmácia em Cascavel, última coleta em{' '}
        {dia(farmacias.ultimaColeta)}.
      </p>
      {dif && (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-gray-400">maior diferença encontrada</p>
          <p className="mt-1 text-sm text-gray-600">
            <Link
              to={`/medivel?q=${encodeURIComponent(dif.nome)}`}
              className="font-bold text-gray-900 hover:text-farma-700"
            >
              {dif.nome}
            </Link>{' '}
            custa {brl(dif.barata.preco)} na {dif.barata.farmacia} e {brl(dif.cara.preco)} na {dif.cara.farmacia}:{' '}
            <span className="font-bold text-farma-700">{brl(dif.diferenca)} de diferença</span>
          </p>
        </div>
      )}
      <Link
        to="/medivel"
        className="inline-block rounded-lg bg-farma-600 px-4 py-2 text-sm font-semibold text-white hover:bg-farma-700"
      >
        Comparar remédios e farmácia
      </Link>
    </div>
  )
}

export default function Economia({ postos, farmacias }: { postos: ResumoPostos; farmacias: ResumoFarmacias }) {
  const [aba, setAba] = useState<Aba>('mercavel')
  const mostra = (id: Aba) => aba === id
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-bold text-gray-900">Economia</h1>
        <p className="text-sm text-gray-500">
          onde comparar mais economiza em Cascavel: as maiores diferenças de preço de hoje, nos mercados, nos postos e
          nas farmácias
        </p>
      </div>
      <FaixaDasVerticais />
      <AbasVerticais aba={aba} aoEscolher={setAba} />

      {mostra('mercavel') && (
        <SecaoVertical vertical={MERCAVEL} titulo="Supermercados">
          <ComDados>
            <MaioresDiferencas />
          </ComDados>
        </SecaoVertical>
      )}
      {mostra('bombavel') && (
        <SecaoVertical vertical={BOMBAVEL} titulo="Combustíveis">
          <EconomiaCombustiveis postos={postos} />
        </SecaoVertical>
      )}
      {mostra('medivel') && (
        <SecaoVertical vertical={MEDIVEL} titulo="Remédios e farmácia">
          <EconomiaFarmacias farmacias={farmacias} />
        </SecaoVertical>
      )}
    </div>
  )
}
