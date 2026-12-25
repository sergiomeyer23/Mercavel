'use client'

import { Nunito } from 'next/font/google'
import { BrandName } from '../components/brand/BrandLogo'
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
import { Laco, LogoDeNatal, PapelDePresente } from './desenhos'
import EspacoDeImagem from './EspacoDeImagem'

interface Caixa {
  to: string
  marca: Brand
  nome: string
  tema: 'light' | 'dark'
  oque: string
  dado: string
  etiqueta: string
}

function CaixaDePresente({ caixa, imagem }: { caixa: Caixa; imagem?: string }) {
  return (
    <Link to={caixa.to} data-vertical={caixa.marca} className="caixa group">
      <span aria-hidden="true" className="tampa" />
      <Laco className="laco" />
      <EspacoDeImagem
        computador={imagem}
        etiqueta={caixa.etiqueta}
        className="caixa-imagem"
        classeDaImagem="object-contain"
        classeDaEtiqueta="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
      >
        <BrandSymbol brand={caixa.marca} mono className="caixa-simbolo" />
      </EspacoDeImagem>
      <span className="caixa-texto">
        <span className="flex">
          <BrandName brand={caixa.marca} size={46} theme={caixa.tema} label={caixa.nome} />
        </span>
        <span className="mt-2 block text-sm font-semibold sm:text-base">{caixa.oque}</span>
        <span className="block text-sm leading-snug sm:text-base">{caixa.dado}</span>
        <span className="abrir">
          <span className="abrir-texto">Abrir </span>
          <span aria-hidden="true" className="abrir-seta">
            →
          </span>
        </span>
      </span>
    </Link>
  )
}

// Modelo 3, "presentes": as três áreas são a primeira coisa da home, em caixas de tamanhos diferentes. O título
// e a busca ficam no meio delas.
const nunito = Nunito({ subsets: ['latin'], weight: '900', display: 'swap', variable: '--font-nunito' })

export default function PresenteDeNatal({ dados }: { dados: DadosPortal }) {
  const { resumo, radar, imagensDeNatal } = dados
  const { mercavel, bombavel, medivel } = resumo
  const dia = diaDaAtualizacao(dados)

  return (
    <div
      data-natal="presente"
      className={`${nunito.variable} relative isolate min-h-screen overflow-x-clip bg-[#A81227] text-white`}
    >
      <BarraDoPortal atualizado={dia} logo={<LogoDeNatal modelo="presente" theme="light" />} />

      <main id="conteudo" className="relative isolate">
        <PapelDePresente className="absolute inset-0 -z-10" />
        <div className="mx-auto w-full max-w-[84rem] px-4 pb-12 sm:px-6">
          <div className="mosaico">
            <div className="area-titulo">
              <h1 className="titulo text-balance">Presente bom é pagar menos.</h1>
              <p className="mt-2 text-base font-medium lg:mt-5 lg:text-xl">Compare os preços de Cascavel.</p>
            </div>
            <div className="area-mercavel">
              <CaixaDePresente
                imagem={imagensDeNatal['3-presente/mercavel']}
                caixa={{
                  to: '/supermercados',
                  marca: 'mercavel',
                  nome: 'Mercavel',
                  tema: 'dark',
                  oque: 'Supermercados',
                  dado: `${mercavel.produtos.toLocaleString('pt-BR')} produtos em ${mercavel.mercados} mercados`,
                  etiqueta: 'Imagem 1: compras',
                }}
              />
            </div>
            <div className="area-bombavel">
              <CaixaDePresente
                imagem={imagensDeNatal['3-presente/bombavel']}
                caixa={{
                  to: '/bomba',
                  marca: 'bombavel',
                  nome: 'Bombavel',
                  tema: 'light',
                  oque: 'Combustíveis',
                  dado: bombavel.gasolina
                    ? `Gasolina a partir de ${brl(bombavel.gasolina.preco)} em ${bombavel.gasolina.coleta}`
                    : `${bombavel.postos} postos`,
                  etiqueta: 'Imagem 2: carro',
                }}
              />
            </div>
            <div className="area-medivel">
              <CaixaDePresente
                imagem={imagensDeNatal['3-presente/medivel']}
                caixa={{
                  to: '/medivel',
                  marca: 'medivel',
                  nome: 'Medivel',
                  tema: 'light',
                  oque: 'Medicamentos',
                  dado: `${medivel.precos.toLocaleString('pt-BR')} preços em ${medivel.farmacias} farmácias`,
                  etiqueta: 'Imagem 3: farmácia',
                }}
              />
            </div>
            <div className="area-busca rounded-2xl bg-[#FFF6E6] p-4 text-[#3b1218] sm:p-5">
              <BuscaDoPortal gasolina={bombavel.gasolina} />
              <Atualizacao dados={dados} className="mt-4" />
            </div>
          </div>

          <div className="radar-deitado mt-6 lg:mt-8">
            <RadarEconomia radar={radar} atualizadoEm={dia} />
          </div>
          <RodapeDoPortal comVideo={false} />
        </div>
      </main>
    </div>
  )
}
