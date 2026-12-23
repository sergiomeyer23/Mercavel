'use client'

import BarraDoPortal from '../components/portal/BarraDoPortal'
import BuscaDoPortal from '../components/portal/BuscaDoPortal'
import RadarEconomia from '../components/portal/RadarEconomia'
import RodapeDoPortal from '../components/portal/RodapeDoPortal'
import VerticaisDoPortal from '../components/portal/VerticaisDoPortal'
import BrandSymbol from '../components/brand/BrandSymbol'
import type { Brand } from '../components/brand/brand-config'
import { Link } from '../navegacao'
import type { DadosPortal } from '../servidor-portal'
import Atualizacao, { diaDaAtualizacao } from './Atualizacao'
import { CidadeProvisoria, LogoDeNatal, VaralDeLuzes } from './desenhos'
import EspacoDeImagem from './EspacoDeImagem'

const SEM_ATALHOS: { rotulo: string; termo: string }[] = []

// Modelo 1, "pôster": a imagem da cidade ocupa a primeira tela inteira. O título gigante e a busca ficam
// embaixo, com as três áreas presas na busca. O resto da home vem depois da rolagem.
export default function CascavelIluminada({ dados }: { dados: DadosPortal }) {
  const { resumo, radar, imagensDeNatal } = dados
  const dia = diaDaAtualizacao(dados)
  const areas: { to: string; marca: Brand; numero: number; nome: string }[] = [
    { to: '/supermercados', marca: 'mercavel', numero: resumo.mercavel.mercados, nome: 'mercados' },
    { to: '/bomba', marca: 'bombavel', numero: resumo.bombavel.postos, nome: 'postos' },
    { to: '/medivel', marca: 'medivel', numero: resumo.medivel.farmacias, nome: 'farmácias' },
  ]

  return (
    <div
      data-natal="iluminada"
      className="relative isolate min-h-screen overflow-x-clip bg-[#0b0a1f] text-slate-100"
    >
      <BarraDoPortal atualizado={dia} logo={<LogoDeNatal modelo="iluminada" />} />

      <main id="conteudo">
        <section className="poster relative isolate -mt-16 flex flex-col justify-end overflow-clip">
          <EspacoDeImagem
            computador={imagensDeNatal['1-cascavel/fundo-computador']}
            celular={imagensDeNatal['1-cascavel/fundo-celular']}
            etiqueta="Imagem 1: fundo da cidade"
            className="ceu absolute inset-0 -z-20"
            classeDaEtiqueta="left-1/2 top-[24%] -translate-x-1/2"
          >
            <CidadeProvisoria className="cidade absolute inset-x-0 w-full" />
          </EspacoDeImagem>
          <div aria-hidden="true" className="penumbra absolute inset-0 -z-10" />
          <VaralDeLuzes className="absolute inset-x-0 top-16 -z-10" />

          <div className="mx-auto w-full max-w-[84rem] px-4 pb-5 sm:px-8 sm:pb-9">
            <h1 className="letreiro font-extrabold tracking-[-0.045em] text-white">
              Cascavel <span className="text-[#FFD36B]">acendeu.</span>
            </h1>
            <p className="mt-3 max-w-2xl text-pretty text-base leading-snug text-slate-100 sm:mt-4 sm:text-xl">
              Neste Natal, compare antes de comprar em supermercados, postos e farmácias.
            </p>

            <div className="balcao mt-5 rounded-2xl p-2 sm:mt-6 lg:flex lg:items-stretch lg:gap-2">
              <div className="busca-larga lg:flex-1">
                <BuscaDoPortal gasolina={null} atalhos={SEM_ATALHOS} exemplo="panettone" />
              </div>
              <ul className="mt-2 grid grid-cols-3 lg:mt-0 lg:w-[32rem]" aria-label="Áreas">
                {areas.map((a) => (
                  <li key={a.to} className="border-l border-white/15 first:border-l-0 lg:first:border-l">
                    <Link
                      to={a.to}
                      data-atalho={a.marca}
                      className="flex h-full items-center justify-center gap-2 rounded-lg px-1 py-2 text-white hover:bg-white/10 sm:gap-3"
                    >
                      <BrandSymbol brand={a.marca} size={26} className="hidden min-[360px]:block" />
                      <span className="leading-tight">
                        <span className="block text-lg font-bold tabular-nums">{a.numero}</span>
                        <span className="block text-sm">{a.nome}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <div className="mx-auto w-full max-w-6xl px-4 pb-12 pt-8 sm:px-6 lg:pt-12">
          <Atualizacao dados={dados} className="mb-4 text-slate-200" />
          <div className="radar-deitado">
            <RadarEconomia radar={radar} atualizadoEm={dia} />
          </div>
          <VerticaisDoPortal resumo={resumo} />
          <RodapeDoPortal comVideo={false} />
        </div>
      </main>
    </div>
  )
}
