'use client'

import { MaviEntradaHome } from '../components/mavi/MaviEntradaHome'
import BarraDoPortal from '../components/portal/BarraDoPortal'
import BuscaDoPortal from '../components/portal/BuscaDoPortal'
import { ComoFuncionaMovel, OrigemDosPrecosMovel } from '../components/portal/ComoFuncionaMovel'
import ContinuarListaHome from '../components/portal/ContinuarListaHome'
import { IconeCheck } from '../components/portal/Icones'
import { CartaoDeProva, LinhaDeProva } from '../components/portal/ProvaDeEconomia'
import RadarEconomia from '../components/portal/RadarEconomia'
import RodapeDoPortal from '../components/portal/RodapeDoPortal'
import { SecaoDiferencas } from '../components/portal/SecaoDiferencas'
import type { EstadoDaSecao } from '../components/portal/SecaoDiferencas'
import VerticaisDoPortal from '../components/portal/VerticaisDoPortal'
import { ANCORA_COMO_FUNCIONA, ANCORA_ORIGEM_PRECOS } from '../links-do-site'
import type { ResumoDoMenu } from '../links-do-site'
import { Link } from '../navegacao'
import { formatarAtualizacao } from '../resumo-portal'
import type { DadosPortal } from '../servidor-portal'

const PASSOS = [
  {
    numero: '1',
    titulo: 'Busque o produto.',
    texto: 'Digite o nome do produto que você quer comparar.',
  },
  {
    numero: '2',
    titulo: 'Compare os mercados.',
    texto: 'O mesmo produto, lado a lado, com a data de cada preço.',
  },
  {
    numero: '3',
    titulo: 'Monte sua lista.',
    texto: 'Adicione o que você compra e compare o total por mercado antes de sair.',
  },
]

interface PropsPortal {
  dados: DadosPortal
  resumoMenu: ResumoDoMenu
  /** Estado da prova e das diferenças no celular. */
  estado?: EstadoDaSecao
}

// Home estática do Mercavel: os números e as maiores diferenças são calculados no build
// (src/servidor-portal.ts), então a página abre sem baixar prices.json nem products.json.
// O despacho da home (02/01/2027) redesenhou só o celular: abaixo de md valem os blocos md:hidden,
// do tablet para cima os max-md:hidden, que são os de antes. É CSS, e não useCelular, para o HTML do
// build já chegar certo nos dois tamanhos.
export default function Portal({ dados, resumoMenu, estado = 'pronto' }: PropsPortal) {
  const { resumo, radar, diferencas, diferencasDaHome, atualizadoEm } = dados
  const atualizado = atualizadoEm ? formatarAtualizacao(atualizadoEm) : null
  const mercados = resumo.mercavel.mercados

  return (
    // o respiro de baixo deixa o fim do rodapé alcançável acima do botão flutuante da Mavi
    <div className="flex min-h-screen flex-col bg-white pb-[calc(6rem+env(safe-area-inset-bottom))] text-mavi-texto">
      <BarraDoPortal atualizado={atualizado} resumoMenu={resumoMenu} />

      <main id="conteudo" className="flex-1">
        {/* Primeira tela: resultado e busca */}
        <section className="bg-gradient-to-b from-mavi-fundo to-white md:border-b md:border-mavi-borda">
          <div className="mx-auto max-w-5xl px-4 pt-3 sm:px-6 md:py-12">
            <h1 className="max-w-2xl text-[34px] font-extrabold leading-[1.12] tracking-[-0.045em] text-mavi-texto max-[380px]:text-[31px] md:text-balance md:text-5xl md:tracking-tight">
              Onde está mais barato em Cascavel hoje?
            </h1>
            <p className="mt-2 text-sm leading-5 text-mavi-apoio max-[380px]:text-[13px] max-[380px]:tracking-tight md:hidden">
              Compare antes de sair de casa. Grátis, sem cadastro.
            </p>
            <p className="mt-3 max-w-xl text-pretty text-lg text-mavi-apoio max-md:hidden">
              Compare o preço do mesmo produto nos mercados da cidade antes de sair de casa. De graça, sem
              cadastro.
            </p>

            <div className="mt-4 md:mt-6">
              <BuscaDoPortal />
            </div>

            <ContinuarListaHome />

            <div className="md:hidden">
              {estado !== 'erro' && (
                <CartaoDeProva
                  economia={radar.economia}
                  mercados={mercados}
                  carregando={estado === 'carregando'}
                />
              )}
            </div>
            <p className="mt-4 flex items-center gap-2 text-sm font-medium text-slate-700 max-md:hidden">
              <IconeCheck className="h-4 w-4 shrink-0 text-marca-700" />
              <span>
                {resumo.mercavel.produtos.toLocaleString('pt-BR')} produtos em {mercados} mercados de Cascavel
              </span>
            </p>
          </div>
        </section>

        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          {/* Onde a diferença está grande */}
          <div className="md:hidden">
            <SecaoDiferencas diferencas={diferencasDaHome} coletadoEm={atualizadoEm} estado={estado} />
          </div>
          <div className="max-md:hidden">
            <RadarEconomia radar={radar} diferencas={diferencas} atualizadoEm={atualizado} />
          </div>

          {/* Abaixo da primeira tela de propósito: com este card à vista o flutuante some no celular e
              recolhe no desktop. */}
          <MaviEntradaHome />

          <div id={ANCORA_COMO_FUNCIONA} className="scroll-mt-16">
            <div className="md:hidden">
              <ComoFuncionaMovel />
              <LinhaDeProva economia={radar.economia} mercados={mercados} coletadoEm={atualizadoEm} />
            </div>
            <ComoFuncionaLargo />
          </div>

          {/* No celular, Combustível e Farmácia moram no grupo Comparar do menu */}
          <div className="border-t border-slate-200 max-md:hidden">
            <VerticaisDoPortal resumo={resumo} />
          </div>

          <div id={ANCORA_ORIGEM_PRECOS} className="scroll-mt-16">
            <div className="md:hidden">
              <OrigemDosPrecosMovel />
            </div>
            <OrigemDosPrecosLarga />
          </div>
        </div>
      </main>

      <RodapeDoPortal />
    </div>
  )
}

function ComoFuncionaLargo() {
  return (
    <section aria-labelledby="como-funciona-titulo" className="border-t border-slate-200 py-10 max-md:hidden">
      <h2 id="como-funciona-titulo" className="text-2xl font-bold tracking-tight text-tinta-900">
        Como funciona
      </h2>
      <ol className="mt-5 grid grid-cols-3 gap-4">
        {PASSOS.map((passo) => (
          <li key={passo.numero} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-marca-100 text-sm font-bold text-marca-900">
              {passo.numero}
            </span>
            <h3 className="mt-3 text-base font-bold text-tinta-900">{passo.titulo}</h3>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{passo.texto}</p>
          </li>
        ))}
      </ol>
      <div className="mt-5">
        <Link
          to="/lista"
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-marca-500 px-5 py-2.5 text-sm font-bold text-tinta-900 hover:bg-marca-400"
        >
          Montar minha lista
        </Link>
      </div>
    </section>
  )
}

function OrigemDosPrecosLarga() {
  return (
    <section aria-labelledby="origem-precos-titulo" className="border-t border-slate-200 py-10 max-md:hidden">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 id="origem-precos-titulo" className="text-2xl font-bold tracking-tight text-tinta-900">
          De onde vêm os preços
        </h2>
        <p className="mt-2 max-w-3xl text-base text-slate-700">
          Os preços vêm das lojas online dos mercados e são atualizados todo dia. Cada preço mostra a data da
          coleta. Se um preço estiver velho, ele aparece com a data velha, sem disfarce. Achou preço diferente
          na prateleira? Mande pra gente em Contribuir.
        </p>
        <div className="mt-4">
          <Link
            to="/contribuir"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-tinta-900 hover:border-marca-500 hover:bg-marca-50"
          >
            Enviar um preço
          </Link>
        </div>
      </div>
    </section>
  )
}
