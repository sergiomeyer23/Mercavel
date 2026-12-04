import { useEffect, useState } from 'react'
import { coletas, markets } from '../data'
import {
  carregarHistoricoDoProduto,
  diaDeBrasilia,
  DIAS_DO_HISTORICO,
  resumoDaSerie,
  seriesDiarias,
} from '../historico'
import type { HistoricoDoProduto } from '../historico'
import { brl } from '../utils'

const LARGURA = 640
const ALTURA = 200
const MARGEM = { esquerda: 64, direita: 12, topo: 12, baixo: 26 }

const diaCurto = (dia: string) => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`

// último dia com coleta (o gráfico termina nele)
function diaDaUltimaColeta() {
  const dias = Object.values(coletas).map(diaDeBrasilia).sort()
  return dias[dias.length - 1] ?? diaDeBrasilia(new Date().toISOString())
}

// evolução do preço em cada mercado nos últimos 30 dias: gráfico em degraus (o preço vale até a
// coleta seguinte) e uma tabela com o começo, o atual, o menor e o maior do período
export default function HistoricoPrecos({ produtoId }: { produtoId: string }) {
  const [carregado, setCarregado] = useState<{ id: string; historico: HistoricoDoProduto } | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    let ativo = true
    setErro(false)
    carregarHistoricoDoProduto(produtoId).then(
      (historico) => ativo && setCarregado({ id: produtoId, historico }),
      () => ativo && setErro(true),
    )
    return () => {
      ativo = false
    }
  }, [produtoId])

  const titulo = <h2 className="mb-3 text-lg font-bold text-gray-900">Histórico de preços (últimos {DIAS_DO_HISTORICO} dias)</h2>

  if (erro) {
    return (
      <section>
        {titulo}
        <p className="text-sm text-gray-500">não deu pra carregar o histórico agora.</p>
      </section>
    )
  }
  if (!carregado || carregado.id !== produtoId) {
    return (
      <section aria-busy="true">
        {titulo}
        <p className="text-sm text-gray-400">carregando histórico...</p>
      </section>
    )
  }

  const { dias, series } = seriesDiarias(carregado.historico, diaDaUltimaColeta())
  if (series.length === 0) {
    return (
      <section>
        {titulo}
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">
          ainda não há histórico de preço deste produto
        </p>
      </section>
    )
  }

  const todos = series.flatMap((s) => s.valores.filter((v): v is number => v !== null))
  const menor = Math.min(...todos)
  const maior = Math.max(...todos)
  const folga = maior === menor ? Math.max(1, menor * 0.1) : (maior - menor) * 0.1
  const yMin = Math.max(0, menor - folga)
  const yMax = maior + folga
  const larguraUtil = LARGURA - MARGEM.esquerda - MARGEM.direita
  const alturaUtil = ALTURA - MARGEM.topo - MARGEM.baixo
  const x = (i: number) => MARGEM.esquerda + (dias.length > 1 ? (i / (dias.length - 1)) * larguraUtil : larguraUtil / 2)
  const y = (v: number) => MARGEM.topo + ((yMax - v) / (yMax - yMin)) * alturaUtil

  // degraus: o preço fica reto até o dia em que muda; dia sem preço interrompe a linha
  function caminho(valores: (number | null)[]) {
    let d = ''
    let anterior: number | null = null
    valores.forEach((v, i) => {
      if (v === null) {
        anterior = null
        return
      }
      // começo de trecho: o h0.1 com ponta redonda vira um ponto, visível mesmo se o trecho tiver um dia só
      if (anterior === null) d += `M${x(i).toFixed(1)},${y(v).toFixed(1)}h0.1`
      else d += `H${x(i).toFixed(1)}V${y(v).toFixed(1)}`
      anterior = v
    })
    return d
  }

  const linhasY = [yMax, (yMax + yMin) / 2, yMin]
  const marcasX = [0, Math.floor((dias.length - 1) / 2), dias.length - 1]
  const mercado = (id: string) => markets.find((m) => m.id === id)

  return (
    <section>
      {titulo}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <svg
          viewBox={`0 0 ${LARGURA} ${ALTURA}`}
          className="h-auto w-full"
          role="img"
          aria-label={`evolução do preço de ${diaCurto(dias[0])} a ${diaCurto(dias[dias.length - 1])} em ${series.length} mercados`}
        >
          {linhasY.map((v) => (
            <g key={v}>
              <line x1={MARGEM.esquerda} x2={LARGURA - MARGEM.direita} y1={y(v)} y2={y(v)} className="stroke-gray-100" />
              <text x={MARGEM.esquerda - 6} y={y(v) + 4} textAnchor="end" className="fill-gray-400 text-[11px]">
                {brl(v)}
              </text>
            </g>
          ))}
          {marcasX.map((i, n) => (
            <text
              key={i}
              x={x(i)}
              y={ALTURA - 6}
              // a primeira data alinha pela esquerda e a última pela direita, pra não sair do gráfico
              textAnchor={n === 0 ? 'start' : n === marcasX.length - 1 ? 'end' : 'middle'}
              className="fill-gray-400 text-[11px]"
            >
              {diaCurto(dias[i])}
            </text>
          ))}
          {series.map((s) => (
            <path
              key={s.marketId}
              d={caminho(s.valores)}
              fill="none"
              stroke={mercado(s.marketId)?.cor ?? '#6b7280'}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
        </svg>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600">
          {series.map((s) => (
            <li key={s.marketId} className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: mercado(s.marketId)?.cor ?? '#6b7280' }} />
              {mercado(s.marketId)?.shortName ?? s.marketId}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
              <th className="px-4 py-2.5">mercado</th>
              <th className="px-4 py-2.5">no começo</th>
              <th className="px-4 py-2.5">agora</th>
              <th className="px-4 py-2.5">menor</th>
              <th className="px-4 py-2.5">maior</th>
              <th className="px-4 py-2.5 text-right">variação</th>
            </tr>
          </thead>
          <tbody>
            {series.map((s) => {
              const r = resumoDaSerie(s.valores)
              if (!r) return null
              const variacao = r.atual !== null ? r.atual - r.inicio : null
              return (
                <tr key={s.marketId} className="border-b border-gray-50 last:border-0">
                  <td className="px-4 py-2.5 font-semibold text-gray-800">{mercado(s.marketId)?.name ?? s.marketId}</td>
                  <td className="px-4 py-2.5 text-gray-600">{brl(r.inicio)}</td>
                  <td className="px-4 py-2.5 font-bold text-gray-900">{r.atual !== null ? brl(r.atual) : 'sem estoque'}</td>
                  <td className="px-4 py-2.5 text-gray-600">{brl(r.menor)}</td>
                  <td className="px-4 py-2.5 text-gray-600">{brl(r.maior)}</td>
                  <td
                    className={`px-4 py-2.5 text-right font-semibold ${
                      variacao === null || variacao === 0 ? 'text-gray-500' : variacao < 0 ? 'text-marca-700' : 'text-red-600'
                    }`}
                  >
                    {variacao === null
                      ? '—'
                      : variacao === 0
                        ? 'igual'
                        : `${variacao > 0 ? '+' : '−'}${brl(Math.abs(variacao))} (${((variacao / r.inicio) * 100)
                            .toFixed(1)
                            .replace('.', ',')}%)`}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-gray-400">
        um ponto por coleta diária; o preço vale até a coleta seguinte. linha interrompida = sem estoque no site do mercado.
      </p>
    </section>
  )
}
