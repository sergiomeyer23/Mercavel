'use client'

import dynamic from 'next/dynamic'
import BarraDoPortal from '../components/portal/BarraDoPortal'
import BuscaDoPortal from '../components/portal/BuscaDoPortal'
import FundoAmbiente from '../components/portal/FundoAmbiente'
import { IconeCheck } from '../components/portal/Icones'
import RadarEconomia from '../components/portal/RadarEconomia'
import RodapeDoPortal from '../components/portal/RodapeDoPortal'
import VerticaisDoPortal from '../components/portal/VerticaisDoPortal'
import { useModeloDeNatal } from '../natal/useModelo'
import { formatarAtualizacao } from '../resumo-portal'
import type { DadosPortal } from '../servidor-portal'

// tema de Natal: temporário, só baixa quando está ligado (ver src/natal/tema.ts)
const PortalDeNatal = dynamic(() => import('../natal/PortalDeNatal'))

// A home é a porta de entrada das três verticais, em tema escuro e com o próprio topo e rodapé (o Layout
// das outras páginas fica de fora na rota "/", ver components/Layout.tsx). Os números vêm calculados no
// build (src/servidor-portal.ts), então a página abre sem baixar a base de preços de nenhuma vertical.
export default function Portal({ dados }: { dados: DadosPortal }) {
  const natal = useModeloDeNatal()
  const { resumo, radar, atualizadoEm, video } = dados
  const atualizado = atualizadoEm ? formatarAtualizacao(atualizadoEm) : null

  if (natal) return <PortalDeNatal modelo={natal} dados={dados} />

  return (
    <div className="relative isolate min-h-screen bg-[#0b1114] text-slate-100">
      <BarraDoPortal atualizado={atualizadoEm ? formatarAtualizacao(atualizadoEm).slice(0, 5) : null} />

      <main id="conteudo" className="mx-auto w-full max-w-6xl px-4 pb-12 pt-4 sm:px-6 lg:pt-7">
        <div className="mb-4 flex min-h-10 items-center justify-between gap-2 sm:mb-6">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-300">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-400" />
            Cascavel, PR
          </p>
          <FundoAmbiente video={video} />
        </div>
        <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-12">
          <div>
            <h1 className="max-w-2xl text-balance text-[2rem] font-bold leading-[1.1] tracking-tight text-white sm:text-5xl xl:text-6xl">
              Compare preços em Cascavel <span className="text-emerald-300">antes de comprar</span>
            </h1>
            <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-slate-100 [text-shadow:0_1px_6px_rgba(0,0,0,0.85)] sm:text-lg">
              Veja onde pagar menos em supermercados, postos e farmácias.
            </p>
            <div className="mt-5">
              <BuscaDoPortal gasolina={resumo.bombavel.gasolina?.preco ?? null} />
            </div>
            <p className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-slate-200 [text-shadow:0_1px_6px_rgba(0,0,0,0.85)]">
              <IconeCheck className="h-4 w-4 text-emerald-400" />
              {resumo.estabelecimentos} estabelecimentos
              {atualizado && <span className="basis-full sm:basis-auto sm:border-l sm:border-white/40 sm:pl-2">Atualizado em {atualizado}</span>}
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
