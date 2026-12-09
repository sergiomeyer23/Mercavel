'use client'

import BarraDoPortal from '../components/portal/BarraDoPortal'
import BuscaDoPortal from '../components/portal/BuscaDoPortal'
import FundoAmbiente from '../components/portal/FundoAmbiente'
import { IconeCheck } from '../components/portal/Icones'
import RadarEconomia from '../components/portal/RadarEconomia'
import RodapeDoPortal from '../components/portal/RodapeDoPortal'
import VerticaisDoPortal from '../components/portal/VerticaisDoPortal'
import { formatarAtualizacao } from '../resumo-portal'
import type { DadosPortal } from '../servidor-portal'

// A home é a porta de entrada das três verticais, em tema escuro e com o próprio topo e rodapé (o Layout
// das outras páginas fica de fora na rota "/", ver components/Layout.tsx). Os números vêm calculados no
// build (src/servidor-portal.ts), então a página abre sem baixar a base de preços de nenhuma vertical.
export default function Portal({ dados }: { dados: DadosPortal }) {
  const { resumo, radar, atualizadoEm, video } = dados
  const atualizado = atualizadoEm ? formatarAtualizacao(atualizadoEm) : null

  return (
    <div className="relative isolate min-h-screen bg-[#0b1114] text-slate-100">
      <FundoAmbiente video={video} />
      <BarraDoPortal atualizado={atualizadoEm ? formatarAtualizacao(atualizadoEm).slice(0, 5) : null} />

      <main id="conteudo" className="mx-auto w-full max-w-6xl px-4 pb-24 pt-10 sm:px-6 lg:pt-16">
        <section className="grid grid-cols-[minmax(0,1fr)] items-start gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
          <div>
            <p className="inline-flex rounded-full border border-emerald-400/25 bg-emerald-950/60 px-3 py-1 text-sm font-semibold tracking-wider text-emerald-300">
              CASCAVEL / PR • PREÇOS ATUALIZADOS
            </p>
            <h1 className="mt-5 max-w-2xl text-balance text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl">
              Compare preços em Cascavel antes de comprar
            </h1>
            <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-slate-100 [text-shadow:0_1px_6px_rgba(0,0,0,0.85)] sm:text-lg">
              Pesquise um produto, remédio ou combustível e veja onde custa menos, com a data de cada coleta.
            </p>
            <div className="mt-7">
              <BuscaDoPortal gasolina={resumo.bombavel.gasolina?.preco ?? null} />
            </div>
            <p className="mt-5 flex items-center gap-1.5 text-sm text-slate-100 [text-shadow:0_1px_6px_rgba(0,0,0,0.85)]">
              <IconeCheck className="h-4 w-4 text-emerald-400" />
              {resumo.estabelecimentos} estabelecimentos
              {atualizado ? ` • Última atualização: ${atualizado}` : ''}
            </p>
          </div>

          <RadarEconomia radar={radar} atualizadoEm={atualizado ? atualizado.slice(0, 5) : null} />
        </section>

        <VerticaisDoPortal resumo={resumo} />
        <RodapeDoPortal />
      </main>
    </div>
  )
}
