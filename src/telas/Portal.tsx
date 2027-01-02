'use client'

import { MaviEntradaHome } from '../components/mavi/MaviEntradaHome'
import BarraDoPortal from '../components/portal/BarraDoPortal'
import BuscaDoPortal from '../components/portal/BuscaDoPortal'
import ContinuarListaHome from '../components/portal/ContinuarListaHome'
import { IconeCheck } from '../components/portal/Icones'
import RadarEconomia from '../components/portal/RadarEconomia'
import RodapeDoPortal from '../components/portal/RodapeDoPortal'
import VerticaisDoPortal from '../components/portal/VerticaisDoPortal'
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

// Home estática do Mercavel: os números e as maiores diferenças são calculados no build
// (src/servidor-portal.ts), então a página abre sem baixar prices.json nem products.json.
export default function Portal({ dados }: { dados: DadosPortal }) {
  const { resumo, radar, diferencas, atualizadoEm } = dados
  const atualizado = atualizadoEm ? formatarAtualizacao(atualizadoEm) : null

  return (
    // o respiro de baixo deixa o fim do rodapé alcançável acima do botão flutuante da Mavi
    <div className="flex min-h-screen flex-col bg-white pb-[calc(6rem+env(safe-area-inset-bottom))] text-mavi-texto">
      <BarraDoPortal atualizado={atualizado} />

      <main id="conteudo" className="flex-1">
        {/* 2. Primeira tela: resultado e busca */}
        <section className="border-b border-mavi-borda bg-gradient-to-b from-mavi-fundo to-white">
          <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
            <h1 className="max-w-2xl text-balance text-[34px] font-extrabold leading-[1.12] tracking-tight text-mavi-texto sm:text-5xl">
              Onde está mais barato em Cascavel hoje?
            </h1>
            <p className="mt-3 max-w-xl text-pretty text-base leading-relaxed text-mavi-apoio sm:text-lg">
              Compare o preço do mesmo produto nos mercados da cidade antes de sair de casa. De graça, sem cadastro.
            </p>

            <div className="mt-6">
              <BuscaDoPortal />
            </div>

            <ContinuarListaHome />

            <p className="mt-4 flex items-center gap-2 text-sm font-medium text-slate-700">
              <IconeCheck className="h-4 w-4 shrink-0 text-marca-700" />
              <span>
                {resumo.mercavel.produtos.toLocaleString('pt-BR')} produtos em {resumo.mercavel.mercados} mercados de Cascavel
              </span>
            </p>
          </div>
        </section>

        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          {/* 3. Onde a diferença está grande */}
          <RadarEconomia radar={radar} diferencas={diferencas} atualizadoEm={atualizado} />

          {/* Abaixo da primeira tela de propósito: com este card à vista o flutuante recolhe, e a
              referência aprovada pede a pílula inteira ao abrir a home. */}
          <MaviEntradaHome />

          {/* 4. Como funciona */}
          <section aria-labelledby="como-funciona-titulo" className="border-t border-slate-200 py-8 sm:py-10">
            <h2 id="como-funciona-titulo" className="text-xl font-bold tracking-tight text-tinta-900 sm:text-2xl">
              Como funciona
            </h2>
            <ol className="mt-5 grid gap-4 sm:grid-cols-3">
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

          {/* 5. Também compara */}
          <div className="border-t border-slate-200">
            <VerticaisDoPortal resumo={resumo} />
          </div>

          {/* 6. De onde vêm os preços */}
          <section aria-labelledby="origem-precos-titulo" className="border-t border-slate-200 py-8 sm:py-10">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <h2 id="origem-precos-titulo" className="text-xl font-bold tracking-tight text-tinta-900 sm:text-2xl">
                De onde vêm os preços
              </h2>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-700 sm:text-base">
                Os preços vêm das lojas online dos mercados e são atualizados todo dia. Cada preço mostra a data da
                coleta. Se um preço estiver velho, ele aparece com a data velha, sem disfarce. Achou preço diferente na
                prateleira? Mande pra gente em Contribuir.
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
        </div>
      </main>

      {/* 7. Rodapé */}
      <RodapeDoPortal />
    </div>
  )
}
