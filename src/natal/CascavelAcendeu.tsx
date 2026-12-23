'use client'

import { useState } from 'react'
import BarraDoPortal from '../components/portal/BarraDoPortal'
import BuscaDoPortal from '../components/portal/BuscaDoPortal'
import FundoAmbiente from '../components/portal/FundoAmbiente'
import RadarEconomia from '../components/portal/RadarEconomia'
import RodapeDoPortal from '../components/portal/RodapeDoPortal'
import VerticaisDoPortal from '../components/portal/VerticaisDoPortal'
import { Link } from '../navegacao'
import type { DadosPortal } from '../servidor-portal'
import Atualizacao, { diaDaAtualizacao } from './Atualizacao'
import Arvore3D from './arvore/Arvore3D'
import { LogoDeNatal, VaralDeLuzes } from './desenhos'

// Modelo 4: a cidade à noite (o mesmo vídeo da home) com um varal de lâmpadas e uma árvore em 3D que gira.
// Cada luz grande da árvore é um lugar com preço na base, na cor da área dele.
export default function CascavelAcendeu({ dados }: { dados: DadosPortal }) {
  const [acesa, setAcesa] = useState(true)
  const [parada, setParada] = useState(false)
  const [em3D, setEm3D] = useState(false)
  const { resumo, radar, video } = dados
  const dia = diaDaAtualizacao(dados)
  const legenda = [
    { to: '/supermercados', cor: 'bg-[#03E2A5]', texto: `${resumo.mercavel.mercados} mercados` },
    { to: '/bomba', cor: 'bg-[#FFC043]', texto: `${resumo.bombavel.postos} postos` },
    { to: '/medivel', cor: 'bg-[#FF7A84]', texto: `${resumo.medivel.farmacias} farmácias` },
  ]

  return (
    <div
      data-natal="arvore"
      data-luzes={acesa ? 'acesas' : 'apagadas'}
      className="relative isolate min-h-screen overflow-x-clip bg-[#0b1114] text-slate-100"
    >
      <BarraDoPortal atualizado={dia} logo={<LogoDeNatal modelo="arvore" />} />
      <div aria-hidden="true" className="noite fixed inset-0 -z-10" />
      <VaralDeLuzes className="varal absolute inset-x-0 top-16 z-0" />

      <main id="conteudo" className="relative mx-auto w-full max-w-6xl px-4 pb-12 pt-24 sm:px-6">
        <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-10">
          <div>
            <h1 className="max-w-2xl text-balance text-[2.35rem] font-bold leading-[1.06] tracking-tight text-white sm:text-6xl xl:text-[4.25rem]">
              Cascavel acendeu. <span className="text-[#FFD36B]">Compare antes de comprar.</span>
            </h1>
            <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-slate-100 [text-shadow:0_1px_6px_rgba(0,0,0,0.85)] sm:text-lg">
              Neste Natal, veja onde pagar menos em supermercados, postos e farmácias.
            </p>
            <div className="mt-6">
              <BuscaDoPortal gasolina={resumo.bombavel.gasolina?.preco ?? null} />
            </div>
            <Atualizacao
              dados={dados}
              className="mt-4 text-slate-200 [text-shadow:0_1px_6px_rgba(0,0,0,0.85)]"
            />
          </div>

          <div className="flex flex-col items-center">
            <Arvore3D
              acesa={acesa}
              parada={parada}
              aoMudar={setEm3D}
              luzes={{
                mercados: resumo.mercavel.mercados,
                postos: resumo.bombavel.postos,
                farmacias: resumo.medivel.farmacias,
              }}
              className="w-[78%] max-w-[330px] lg:w-full lg:max-w-[400px]"
            />
            <div className="relative z-10 -mt-2 flex w-full max-w-md flex-col items-center gap-1 rounded-2xl border border-[#FFD36B]/25 bg-[#0b1114]/85 px-2 py-3 text-center sm:px-4">
              <p className="text-sm text-slate-100">Cada luz grande é um lugar com preço no site.</p>
              <ul className="flex flex-wrap justify-center gap-x-1" aria-label="Cores das luzes">
                {legenda.map((l) => (
                  <li key={l.to}>
                    <Link
                      to={l.to}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-1.5 py-2 text-sm sm:gap-2 sm:px-2 font-semibold text-white hover:bg-white/10"
                    >
                      <span aria-hidden="true" className={'h-2.5 w-2.5 rounded-full ' + l.cor} />
                      {l.texto}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setAcesa(!acesa)}
                  className="rounded-full px-3 py-2 text-sm font-semibold text-[#FFD36B] hover:bg-white/10"
                >
                  {acesa ? 'Apagar as luzes' : 'Acender as luzes'}
                </button>
                {em3D && (
                  <button
                    type="button"
                    onClick={() => setParada(!parada)}
                    aria-label={parada ? 'Voltar a girar a árvore' : 'Parar a árvore'}
                    title={parada ? 'Voltar a girar' : 'Parar'}
                    className="grid h-9 w-9 place-items-center rounded-full text-[#FFD36B] hover:bg-white/10 motion-reduce:hidden"
                  >
                    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor">
                      <path d={parada ? 'M4 2.5v11l9-5.5z' : 'M4 3h3v10H4zM9 3h3v10H9z'} />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        <div className="radar-deitado mt-10">
          <RadarEconomia radar={radar} atualizadoEm={dia} />
        </div>
        <VerticaisDoPortal resumo={resumo} />
        <RodapeDoPortal />
        <div className="mt-6 flex">
          <FundoAmbiente video={video} />
        </div>
      </main>
    </div>
  )
}
