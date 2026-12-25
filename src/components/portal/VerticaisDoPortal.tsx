'use client'

import { registrarEvento } from '../../eventos'
import { Link } from '../../navegacao'
import type { ResumoPortal } from '../../resumo-portal'
import BrandSymbol from '../brand/BrandSymbol'

// Verticais secundárias ("Também compara"): dois cards menores para Combustível e Farmácia.
// Não inclui card de supermercado porque o supermercado já é o foco da home inteira.
// Nenhum preço antigo aparece aqui sem a data no mesmo destaque.
export default function VerticaisDoPortal({ resumo }: { resumo: ResumoPortal }) {
  const { bombavel, medivel } = resumo

  return (
    <section aria-labelledby="verticais-titulo" className="py-8 sm:py-10">
      <h2 id="verticais-titulo" className="text-xl font-bold tracking-tight text-tinta-900 sm:text-2xl">
        Também compara
      </h2>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Link
          to="/bomba"
          data-vertical="bombavel"
          onClick={() => registrarEvento('clique_combustivel', { origem: 'home' })}
          className="group flex items-start gap-3.5 rounded-2xl border border-bomba-200 bg-white p-5 shadow-sm transition hover:border-bomba-500 hover:bg-bomba-50/40"
        >
          <BrandSymbol brand="bombavel" size={38} className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-tinta-900 group-hover:text-bomba-700">
              Combustível (Bombavel)
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {bombavel.postos.toLocaleString('pt-BR')} postos em Cascavel, dados da ANP.
            </p>
          </div>
          <span aria-hidden="true" className="self-center text-base font-bold text-bomba-700">
            →
          </span>
        </Link>

        <Link
          to="/medivel"
          data-vertical="medivel"
          onClick={() => registrarEvento('clique_farmacia', { origem: 'home' })}
          className="group flex items-start gap-3.5 rounded-2xl border border-farma-200 bg-white p-5 shadow-sm transition hover:border-farma-500 hover:bg-farma-50/40"
        >
          <BrandSymbol brand="medivel" size={38} className="mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-tinta-900 group-hover:text-farma-700">
              Farmácia (Medivel)
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {medivel.precos.toLocaleString('pt-BR')} preços em {medivel.farmacias} farmácias.
            </p>
          </div>
          <span aria-hidden="true" className="self-center text-base font-bold text-farma-700">
            →
          </span>
        </Link>
      </div>
    </section>
  )
}
