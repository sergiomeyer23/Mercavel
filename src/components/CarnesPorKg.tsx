import { coletasDasCarnes, precoQueVale } from '../carnes'
import type { Corte } from '../carnes'
import type { ModoClube } from '../calculos'
import { markets } from '../data'
import { brl, dia } from '../utils'

export default function CarnesPorKg({ cortes, modo }: { cortes: Corte[]; modo: ModoClube }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-gray-500">
        Menor preço por quilo em cada mercado. As peças não são iguais (com ou sem osso, peça ou bife): confira o nome antes de comparar.
      </p>
      <div className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cortes.map((c) => (
          // muitos cortes: cada um fica fechado, mostrando so o menor preco, pra lista caber no celular
          <details key={`${c.animal} ${c.corte}`} open={cortes.length <= 3} className="rounded-xl border border-gray-200 bg-white p-4">
            <summary className="cursor-pointer">
              <h3 className="inline text-sm font-bold text-gray-900">
                {c.corte} <span className="font-normal text-gray-500">· {c.animal}</span>
              </h3>
              <span className="block pl-4 text-xs text-gray-500">
                a partir de {brl(precoQueVale(c.ofertas[0], modo))}/kg · {c.ofertas.length}{' '}
                {c.ofertas.length === 1 ? 'mercado' : 'mercados'}
              </span>
            </summary>
            <ul className="mt-1 divide-y divide-gray-100">
              {c.ofertas.map((o) => {
                const preco = precoQueVale(o, modo)
                return (
                  <li key={o.mercado} className="flex items-start justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-800">
                        {markets.find((m) => m.id === o.mercado)?.shortName ?? o.mercado}
                      </p>
                      <p className="break-words text-xs text-gray-500">
                        {o.link ? (
                          <a href={o.link} target="_blank" rel="noopener noreferrer" className="hover:text-marca-700 hover:underline">
                            {o.nome}
                          </a>
                        ) : (
                          o.nome
                        )}
                      </p>
                      <p className="text-xs text-gray-400">coletado em {dia(o.coletadoEm ?? coletasDasCarnes[o.mercado] ?? null)}</p>
                    </div>
                    <p className="shrink-0 text-right text-sm font-bold text-gray-900">
                      {brl(preco)}
                      <span className="text-xs font-normal text-gray-500">/kg</span>
                      {preco < o.precoKg && (
                        <span className="block text-xs font-normal text-violet-700">no clube · sem: {brl(o.precoKg)}</span>
                      )}
                    </p>
                  </li>
                )
              })}
            </ul>
          </details>
        ))}
      </div>
    </div>
  )
}
