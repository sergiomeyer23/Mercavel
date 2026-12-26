'use client'

import { Young_Serif } from 'next/font/google'
import { useState } from 'react'
import BrandSymbol from '../components/brand/BrandSymbol'
import type { Brand } from '../components/brand/brand-config'
import BarraDoPortal from '../components/portal/BarraDoPortal'
import BuscaDoPortal from '../components/portal/BuscaDoPortal'
import RadarEconomia from '../components/portal/RadarEconomia'
import RodapeDoPortal from '../components/portal/RodapeDoPortal'
import { Link } from '../navegacao'
import type { DadosPortal } from '../servidor-portal'
import { brl } from '../utils'
import Atualizacao, { diaDaAtualizacao } from './Atualizacao'
import type { ItemDaCeia } from './ceia'
import { LogoDeNatal, MesaProvisoria } from './desenhos'
import EspacoDeImagem from './EspacoDeImagem'

const ATALHOS = [
  { rotulo: 'Panettone', termo: 'panettone' },
  { rotulo: 'Espumante', termo: 'espumante' },
  { rotulo: 'Uva-passa', termo: 'uva passa' },
  { rotulo: 'Farofa', termo: 'farofa' },
  { rotulo: 'Lentilha', termo: 'lentilha' },
]

function LinhaDoCardapio({ item }: { item: ItemDaCeia }) {
  const [semFoto, setSemFoto] = useState(false)
  return (
    <Link
      to={`/produto/${item.id}`}
      className="linha-da-ceia group flex items-center gap-3 rounded-lg py-2.5 sm:gap-4"
    >
      <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-[#d9c296] bg-white">
        {item.foto && !semFoto && (
          // foto do catálogo do mercado, como nos cartões de produto
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.foto}
            alt=""
            onError={() => setSemFoto(true)}
            className="absolute inset-[12%] h-[76%] w-[76%] object-contain"
          />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="text-base font-semibold leading-snug group-hover:underline sm:text-lg">
            {item.nome}
          </span>
          <span aria-hidden="true" className="pontinhos hidden flex-1 sm:block" />
        </span>
        <span className="block text-sm leading-snug text-[#5d3a3f]">
          {item.medida.replace(' ', '\u00a0')} no {item.mercadoMenor}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-xl font-bold tabular-nums text-[#0b5239] sm:text-2xl">
          {brl(item.menor)}
        </span>
        <span className="block text-[13px] leading-snug text-[#5d3a3f]">
          {brl(item.maior)} no {item.mercadoMaior}
        </span>
      </span>
    </Link>
  )
}

// Modelo 2, "cardápio": a busca é a primeira coisa da página. Embaixo, tela dividida: a mesa fica parada de
// um lado e, do outro, a ceia rola como um cardápio com preço de verdade.
const youngSerif = Young_Serif({ subsets: ['latin'], weight: '400', display: 'swap', variable: '--font-young-serif' })

export default function MesaDaCeia({ dados }: { dados: DadosPortal }) {
  const { resumo, radar, ceia, imagensDeNatal } = dados
  const dia = diaDaAtualizacao(dados)
  const cesta = ceia
    ? '/lista?aba=comparar&c=' + encodeURIComponent(ceia.itens.map((i) => `${i.id}:1`).join(','))
    : '/lista?aba=comparar'
  const areas: { to: string; marca: Brand; nome: string; dado: string }[] = [
    {
      to: '/supermercados',
      marca: 'mercavel',
      nome: 'Supermercados',
      dado: `${resumo.mercavel.produtos.toLocaleString('pt-BR')} produtos em ${resumo.mercavel.mercados} mercados`,
    },
    {
      to: '/bomba',
      marca: 'bombavel',
      nome: 'Combustíveis',
      dado: resumo.bombavel.gasolina
        ? `Gasolina a partir de ${brl(resumo.bombavel.gasolina.preco)} em ${resumo.bombavel.gasolina.coleta}, ${resumo.bombavel.postos} postos`
        : `${resumo.bombavel.postos} postos`,
    },
    {
      to: '/medivel',
      marca: 'medivel',
      nome: 'Medicamentos',
      dado: `${resumo.medivel.precos.toLocaleString('pt-BR')} preços em ${resumo.medivel.farmacias} farmácias`,
    },
  ]

  return (
    <div
      data-natal="ceia"
      className={`${youngSerif.variable} relative isolate min-h-screen overflow-x-clip bg-[#FFF8EA] text-[#3b1218]`}
    >
      <BarraDoPortal atualizado={dia} logo={<LogoDeNatal modelo="ceia" />} />

      <main id="conteudo">
        <div className="faixa-de-busca bg-[#8E1526] px-4 py-4 sm:px-6">
          <div className="mx-auto max-w-6xl">
            <BuscaDoPortal gasolina={null} atalhos={ATALHOS} exemplo="panettone" />
          </div>
        </div>

        <div className="lg:grid lg:grid-cols-[minmax(0,46fr)_minmax(0,54fr)]">
          <EspacoDeImagem
            computador={imagensDeNatal['2-ceia/mesa-computador']}
            celular={imagensDeNatal['2-ceia/mesa-celular']}
            computadorDesde={1024}
            etiqueta="Imagem 1: mesa vista de cima"
            className="toalha relative h-[15rem] overflow-clip sm:h-[22rem] lg:sticky lg:top-16 lg:h-[calc(100svh-4rem)]"
            classeDaEtiqueta="left-1/2 top-[41%] -translate-x-1/2 -translate-y-1/2"
          >
            <MesaProvisoria className="absolute inset-0 h-full w-full" />
          </EspacoDeImagem>

          <div className="px-4 pb-12 pt-8 sm:px-8 lg:px-12 lg:pt-12">
            <div className="mx-auto max-w-2xl lg:mx-0">
              <h1 className="titulo text-balance text-[2.4rem] leading-[1.04] text-[#8E1526] sm:text-5xl xl:text-6xl">
                A ceia sai mais barata quando você compara.
              </h1>

              {ceia ? (
                <section aria-labelledby="ceia-titulo" className="mt-7">
                  <h2 id="ceia-titulo" className="titulo border-b-2 border-[#8E1526] pb-2 text-xl">
                    Cardápio da ceia
                  </h2>
                  <ul className="divide-y divide-[#e6d5b8]">
                    {ceia.itens.map((i) => (
                      <li key={i.id}>
                        <LinhaDoCardapio item={i} />
                      </li>
                    ))}
                  </ul>
                  <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4 border-t-2 border-[#8E1526] pt-4">
                    <p className="text-base">
                      Cada item onde custa menos
                      <span className="block text-4xl font-extrabold leading-tight tracking-tight tabular-nums text-[#0b5239]">
                        {brl(ceia.menorTotal)}
                      </span>
                      <span className="text-sm text-[#5d3a3f]">
                        No mercado mais caro de cada item: {brl(ceia.maiorTotal)}
                      </span>
                    </p>
                    <Link
                      to={cesta}
                      className="inline-flex items-center rounded-lg bg-[#0b5239] px-5 py-3.5 text-base font-bold text-white hover:bg-[#083f2c]"
                    >
                      Pôr a ceia na cesta{' '}
                      <span aria-hidden="true" className="ml-2">
                        →
                      </span>
                    </Link>
                  </div>
                </section>
              ) : (
                <p className="mt-5 text-lg">Veja onde pagar menos em supermercados, postos e farmácias.</p>
              )}

              <section aria-labelledby="areas-titulo" className="mt-12">
                <h2 id="areas-titulo" className="titulo border-b-2 border-[#8E1526] pb-2 text-xl">
                  Além da ceia
                </h2>
                <ul className="divide-y divide-[#e6d5b8]">
                  {areas.map((a) => (
                    <li key={a.to}>
                      <Link
                        to={a.to}
                        data-vertical={a.marca}
                        className="group flex items-center gap-4 rounded-lg py-3.5"
                      >
                        <span className="flex h-11 w-14 shrink-0 items-center justify-center">
                          <BrandSymbol brand={a.marca} size={38} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-lg font-semibold group-hover:underline">{a.nome}</span>
                          <span className="block text-sm text-[#5d3a3f]">{a.dado}</span>
                        </span>
                        <span aria-hidden="true" className="text-xl text-[#8E1526]">
                          →
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>

              <div className="mt-10">
                <RadarEconomia radar={radar} atualizadoEm={dia} />
              </div>
              <Atualizacao dados={dados} className="mt-5 text-[#5d3a3f]" />
            </div>
          </div>
        </div>

        <div className="relative border-t border-[#e6d5b8] bg-[#FFF8EA]">
          <div className="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6">
            <RodapeDoPortal comVideo={false} />
          </div>
        </div>
      </main>
    </div>
  )
}
