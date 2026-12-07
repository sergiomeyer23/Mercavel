'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from '../navegacao'
import { ICONES, IconeNovidades, NomeVertical } from '../components/LogosVerticais'
import type { ResumoPortal } from '../resumo-portal'
import { brl, caminhoDaBusca } from '../utils'
import { VERTICAIS } from '../verticais'

// a home é a porta de entrada das três verticais: um título geral, uma busca que procura nas três e um
// cartão por vertical com um número real. Os números vêm do resumo calculado no build (src/servidor-portal.ts),
// então a página abre sem baixar a base de preços de nenhuma delas
export default function Portal({ resumo }: { resumo: ResumoPortal }) {
  const navigate = useNavigate()
  const [busca, setBusca] = useState('')

  function procurar(e: FormEvent) {
    e.preventDefault()
    if (busca.trim()) navigate(caminhoDaBusca(busca))
  }

  const numeros: Record<(typeof VERTICAIS)[number]['id'], string> = {
    mercavel: `${resumo.mercavel.produtos.toLocaleString('pt-BR')} produtos · ${resumo.mercavel.mercados} mercados`,
    bombavel: resumo.bombavel.gasolina
      ? `gasolina a partir de ${brl(resumo.bombavel.gasolina.preco)} · ${resumo.bombavel.postos} postos`
      : `${resumo.bombavel.postos} postos`,
    medivel: `${resumo.medivel.precos.toLocaleString('pt-BR')} preços · ${resumo.medivel.farmacias} farmácias`,
  }

  return (
    <div className="space-y-8">
      <section className="rounded-3xl bg-tinta-900 px-6 py-10 text-white sm:px-10 sm:py-14">
        <p className="text-xs font-semibold uppercase tracking-wider text-marca-300">
          supermercados · combustíveis · remédios · Cascavel/PR
        </p>
        <h1 className="mt-3 max-w-2xl text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Compare preços em Cascavel antes de comprar
        </h1>
        <p className="mt-3 max-w-xl text-pretty text-base text-gray-300">
          Pesquise um produto, um remédio ou um combustível e veja onde custa menos, com a data de cada coleta.
        </p>
        <form onSubmit={procurar} role="search" className="mt-6 flex max-w-xl gap-2">
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            aria-label="Buscar produto, remédio ou combustível"
            placeholder="ex: arroz, dipirona, gasolina..."
            className="min-w-0 flex-1 rounded-xl border-0 px-4 py-3 text-base text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-marca-300"
          />
          <button type="submit" className="rounded-xl bg-marca-500 px-6 py-3 text-base font-semibold text-tinta-900 hover:bg-marca-400">
            Buscar
          </button>
        </form>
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
                <span className="mt-1 text-xs text-gray-300 sm:text-sm">{v.chamada}</span>
                <span className="mb-3 mt-2 flex-1 text-xs font-semibold text-gray-100 sm:text-sm">{numeros[v.id]}</span>
                <span className="border-t border-white/15 pt-2 text-xs font-semibold sm:text-sm">Acessar →</span>
              </Link>
            )
          })}
        </div>
      </section>

      <p className="rounded-lg bg-amber-50 px-4 py-2 text-xs text-amber-700">
        de onde vêm os preços: supermercados, dos sites dos próprios mercados; combustíveis, da pesquisa semanal da
        ANP nos postos; remédios, dos sites das farmácias e de envios da comunidade. cada preço mostra a data da coleta.
      </p>
    </div>
  )
}
