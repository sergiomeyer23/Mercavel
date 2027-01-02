'use client'

import { linkWhatsAppDiferenca } from '../../compartilhar'
import { useCesta } from '../../context/BasketContext'
import { registrarEvento } from '../../eventos'
import { Link } from '../../navegacao'
import type { DiferencaPortal, RadarPortal } from '../../resumo-portal'
import { brl } from '../../utils'

// Seção "Onde a diferença está grande": evolui o Radar de Economia para mostrar
// de 3 a 5 produtos reais com a maior diferença entre mercados na última coleta,
// cada preço acompanhado do mercado e da data no mesmo destaque.
export default function RadarEconomia({
  radar,
  diferencas = [],
}: {
  radar: RadarPortal
  diferencas?: DiferencaPortal[]
  atualizadoEm: string | null
}) {
  const { adicionar } = useCesta()
  const { economia } = radar

  if (diferencas.length === 0 && !economia) return null

  return (
    <section aria-labelledby="diferencas-titulo" className="py-8 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="diferencas-titulo" className="text-xl font-bold tracking-tight text-tinta-900 sm:text-2xl">
            Onde a diferença está grande
          </h2>
          <p className="mt-1 text-sm text-slate-600 sm:text-base">
            Os produtos com maior diferença de preço entre os mercados, na última coleta.
          </p>
        </div>
        {economia && (
          <p className="rounded-full border border-marca-200 bg-marca-100 px-3 py-1 text-xs font-semibold text-marca-900 sm:text-sm">
            Economia média de {economia.percentual}% em {economia.produtos.toLocaleString('pt-BR')} produtos
          </p>
        )}
      </div>

      {diferencas.length > 0 && (
        // No celular, este respiro e o selo acima do nome deixam só área vazia do 1º cartão atrás da
        // pílula da Mavi quando a home abre com lista pendente (E05, 390×844).
        <ul className="mt-8 grid gap-3 sm:mt-5 sm:gap-4 md:grid-cols-2">
          {diferencas.map((item) => (
            <li
              key={item.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div>
                <div className="flex flex-col-reverse items-start gap-3 sm:flex-row sm:justify-between sm:gap-2">
                  <Link
                    to={`/produto/${item.id}`}
                    className="min-w-0 text-base font-bold leading-snug text-tinta-900 hover:text-marca-700"
                  >
                    {item.nome}
                  </Link>
                  <span className="shrink-0 rounded-full bg-marca-100 px-2.5 py-1 text-xs font-bold text-marca-900 tabular-nums">
                    -{brl(item.diferenca)}
                  </span>
                </div>

                <dl className="mt-3 space-y-1.5 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 rounded-lg bg-marca-50 px-3 py-2">
                    <dt className="font-medium text-slate-700">Menor preço</dt>
                    <dd className="flex flex-wrap items-baseline justify-end gap-x-1.5 font-bold text-marca-800 tabular-nums">
                      <span>{brl(item.menor.preco)}</span>
                      <span className="font-semibold text-tinta-900">· {item.menor.mercado}</span>
                      <span className="font-semibold text-slate-700">· {item.menor.coleta}</span>
                    </dd>
                  </div>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2 rounded-lg bg-slate-50 px-3 py-2">
                    <dt className="font-medium text-slate-600">Maior preço</dt>
                    <dd className="flex flex-wrap items-baseline justify-end gap-x-1.5 font-semibold text-slate-800 tabular-nums">
                      <span>{brl(item.maior.preco)}</span>
                      <span>· {item.maior.mercado}</span>
                      <span className="text-slate-600">· {item.maior.coleta}</span>
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    adicionar(item.id, item.nome)
                    registrarEvento('produto_adicionado_cesta', { produtoId: item.id, origem: 'home' })
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-marca-500 px-4 py-2 text-sm font-bold text-tinta-900 hover:bg-marca-400"
                >
                  + comparar
                </button>
                <a
                  href={linkWhatsAppDiferenca(item.id)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => registrarEvento('compartilhamento_whatsapp', { produtoId: item.id, origem: 'home' })}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-tinta-900 hover:border-marca-500 hover:bg-marca-50"
                >
                  WhatsApp
                  <span className="sr-only"> — compartilhar {item.nome} (abre em outra aba)</span>
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5">
        <Link
          to="/dashboard"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-tinta-900 hover:border-marca-500 hover:bg-marca-50"
        >
          Ver todas as diferenças <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  )
}
