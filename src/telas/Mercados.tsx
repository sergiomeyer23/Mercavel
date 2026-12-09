'use client'

import { useState } from 'react'
import { Link } from '../navegacao'
import { AbasVerticais, SecaoVertical } from '../components/AbasVerticais'
import type { Aba } from '../components/AbasVerticais'
import ComDados from '../components/ComDados'
import LinksDoPosto from '../components/LinksDoPosto'
import LogoMarca from '../components/LogoMarca'
import MarketLogo from '../components/MarketLogo'
import { markets, prices } from '../data'
import { lojaDaFarmacia } from '../farmacia'
import { marcaDaFarmacia, marcaDoPosto } from '../marcas'
import type { ResumoFarmacias, ResumoPostos } from '../resumo-verticais'
import { dataHora, dia } from '../utils'
import { BOMBAVEL, MEDIVEL, MERCAVEL } from '../verticais'
import { FaixaDasVerticais } from '../components/FotosDaPagina'

function Supermercados() {
  const comPrecos = markets.filter((m) => prices.some((p) => p.marketId === m.id)).length
  return (
    <>
      <p className="text-sm text-gray-500">
        {comPrecos} de {markets.length} mercados já têm preços coletados nos sites, cada um com sua data de coleta
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {markets.map((m) => {
          const obs = prices.filter((p) => p.marketId === m.id)
          const qtdProdutos = new Set(obs.map((o) => o.productId)).size
          let ultima = ''
          for (const o of obs) {
            if (o.collectedAt > ultima) ultima = o.collectedAt
          }
          return (
            <Link
              key={m.id}
              to={`/mercado/${m.slug}`}
              className="rounded-xl border border-gray-200 bg-white p-5 hover:border-marca-400"
            >
              <div className="flex items-center gap-2.5">
                <MarketLogo mercado={m} tamanho="md" />
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-gray-800">{m.name}</h3>
                  <p className="text-xs text-gray-400">
                    {m.city}/{m.state}
                  </p>
                </div>
              </div>
              <p className="mt-2 text-xs text-gray-500">
                {qtdProdutos > 0 ? `${qtdProdutos} produtos · ${obs.length} preços` : 'sem preços coletados ainda'}
              </p>
              <p className="text-xs text-gray-400">última coleta: {ultima ? dataHora(ultima) : '—'}</p>
              <p className="mt-2 text-xs text-gray-500">
                {m.onlineShoppingAvailable ? '✓ tem site pra comprar online' : 'só loja física'}
              </p>
            </Link>
          )
        })}
      </div>
    </>
  )
}

export default function Mercados({ postos, farmacias }: { postos: ResumoPostos; farmacias: ResumoFarmacias }) {
  const [aba, setAba] = useState<Aba>('todos')
  const mostra = (id: Aba) => aba === 'todos' || aba === id
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-bold text-gray-900">Estabelecimentos monitorados</h1>
        <p className="text-sm text-gray-500">
          supermercados, postos de combustível e redes de farmácia de Cascavel que têm preços no site
        </p>
      </div>
      <FaixaDasVerticais />
      <AbasVerticais aba={aba} aoEscolher={setAba} />

      {mostra('mercavel') && (
        <SecaoVertical vertical={MERCAVEL} titulo="Supermercados">
          <ComDados>
            <Supermercados />
          </ComDados>
        </SecaoVertical>
      )}

      {mostra('bombavel') && (
        <SecaoVertical
          vertical={BOMBAVEL}
          titulo="Postos de combustível"
          texto={`${postos.totalPostos} postos com preço na pesquisa da ANP (última coleta: ${dia(postos.ultimaColeta)})`}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {postos.postos.map((p) => (
              <div key={`${p.nome}@@${p.endereco}`} className="rounded-xl border border-gray-200 bg-white p-5">
                <div className="flex items-center gap-2.5">
                  <LogoMarca marca={marcaDoPosto(p.bandeira)} />
                  <div className="min-w-0">
                    <h3 className="font-semibold text-gray-800">{p.nome}</h3>
                    <p className="text-xs text-gray-400">
                      {p.bandeira ? `bandeira ${p.bandeira.toLowerCase()}` : 'sem bandeira informada'}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  {p.endereco}
                  {p.bairro ? ` · ${p.bairro}` : ''}
                </p>
                <p className="text-xs text-gray-400">
                  {p.combustiveis} {p.combustiveis === 1 ? 'combustível' : 'combustíveis'} · coleta de {dia(p.ultimaColeta)}
                </p>
                <LinksDoPosto posto={p} />
              </div>
            ))}
          </div>
        </SecaoVertical>
      )}

      {mostra('medivel') && (
        <SecaoVertical
          vertical={MEDIVEL}
          titulo="Redes de farmácia"
          texto={`${farmacias.farmacias.length} redes com preços coletados nos sites (última coleta: ${dia(farmacias.ultimaColeta)}). A base não traz o endereço de cada loja, então o mapa mostra as unidades da rede em Cascavel.`}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {farmacias.farmacias.map((f) => {
              const loja = lojaDaFarmacia(f.farmacia)
              return (
                <div key={f.farmacia} className="rounded-xl border border-gray-200 bg-white p-5">
                  <div className="flex items-center gap-2.5">
                    <LogoMarca marca={marcaDaFarmacia(f.farmacia)} />
                    <h3 className="font-semibold text-gray-800">{loja.nome}</h3>
                  </div>
                  <p className="mt-2 text-xs text-gray-500">
                    {f.produtos.toLocaleString('pt-BR')} produtos · {f.precos.toLocaleString('pt-BR')} preços
                  </p>
                  <p className="text-xs text-gray-400">coleta de {dia(f.ultimaColeta)}</p>
                  <LinksDoPosto posto={loja} cor="farma" />
                </div>
              )
            })}
          </div>
        </SecaoVertical>
      )}
    </div>
  )
}
