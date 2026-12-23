import { useEffect, useState } from 'react'
import { coletas, markets } from '../data'
import {
  carregarHistoricoDoProduto,
  degrausDoEixo,
  diaDeBrasilia,
  DIAS_DO_HISTORICO,
  resumoDaSerie,
  serieDoMenorPreco,
  seriesDiarias,
  veredictoDoMenorPreco,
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

// uma linha só, o menor preço do dia entre os mercados: é a pergunta que o gráfico responde
// ("está barato hoje?"). o detalhe por mercado fica na tabela; tocar num mercado destaca a linha dele
export default function HistoricoPrecos({ produtoId }: { produtoId: string }) {
  // a key reinicia o componente (erro, destaque e histórico carregado) quando o produto muda
  return <HistoricoDoProdutoAtual key={produtoId} produtoId={produtoId} />
}

function HistoricoDoProdutoAtual({ produtoId }: { produtoId: string }) {
  const [carregado, setCarregado] = useState<{ id: string; historico: HistoricoDoProduto } | null>(null)
  const [erro, setErro] = useState(false)
  const [destaque, setDestaque] = useState<string | null>(null)

  useEffect(() => {
    let ativo = true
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

  const menor = serieDoMenorPreco(series)
  const veredicto = veredictoDoMenorPreco(series)
  const serieDestaque = destaque ? (series.find((s) => s.marketId === destaque) ?? null) : null

  // a escala cobre a linha do menor preço e, com destaque, a linha do mercado
  const desenhados = [menor.valores, ...(serieDestaque ? [serieDestaque.valores] : [])]
  const todos = desenhados.flatMap((v) => v.filter((x): x is number => x !== null))
  const menorValor = Math.min(...todos)
  const maiorValor = Math.max(...todos)
  const folga = maiorValor === menorValor ? Math.max(1, menorValor * 0.1) : (maiorValor - menorValor) * 0.1
  const yMin = Math.max(0, menorValor - folga)
  const yMax = maiorValor + folga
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

  const degraus = degrausDoEixo(menorValor, maiorValor)
  // só desenha os degraus dentro da área do gráfico
  const linhasY = degraus.filter((v) => v > yMin && v < yMax)
  const linhasYVisiveis = linhasY.length > 0 ? linhasY : [menorValor, maiorValor]
  const marcasX = [0, Math.floor((dias.length - 1) / 2), dias.length - 1]
  const mercado = (id: string) => markets.find((m) => m.id === id)

  // último dia com preço na linha principal (a do menor preço, ou a do destaque)
  const linhaPrincipal = serieDestaque ? serieDestaque.valores : menor.valores
  let ultimoIndice = -1
  for (let i = linhaPrincipal.length - 1; i >= 0; i--) {
    if (linhaPrincipal[i] !== null) {
      ultimoIndice = i
      break
    }
  }
  const ultimoValor = ultimoIndice >= 0 ? linhaPrincipal[ultimoIndice] : null
  const mercadoDoUltimo = serieDestaque ? destaque : ultimoIndice >= 0 ? menor.mercados[ultimoIndice] : null
  const rotuloAcima = ultimoValor !== null && y(ultimoValor) > MARGEM.topo + 16

  // rótulos das referências não se sobrepõem: se menor e média estão perto, a média vai pra baixo da linha
  const rotulosJuntos =
    veredicto !== null && veredicto.media !== null && Math.abs(y(veredicto.menor) - y(veredicto.media)) < 16
  const mediaAbaixo =
    veredicto !== null && veredicto.media !== null && (rotulosJuntos || y(veredicto.media) < MARGEM.topo + 16)

  return (
    <section>
      {titulo}
      {veredicto !== null && (
        <p
          className={`mb-3 rounded-xl border px-2 py-2.5 sm:px-4 text-sm ${
            veredicto.tipo === 'menor'
              ? 'border-marca-200 bg-marca-50 text-marca-800'
              : 'border-gray-200 bg-gray-50 text-gray-700'
          }`}
        >
          {veredicto.tipo === 'menor' && (
            <>
              Hoje é o <strong>menor preço dos últimos {DIAS_DO_HISTORICO} dias</strong>
              {veredicto.mercado ? ` · no ${mercado(veredicto.mercado)?.name ?? veredicto.mercado}` : ''}
            </>
          )}
          {veredicto.tipo === 'acima' && (
            <>
              Hoje está <strong>{brl(veredicto.diferenca)} acima do menor</strong> dos últimos {DIAS_DO_HISTORICO} dias
              {veredicto.mercado ? ` · no ${mercado(veredicto.mercado)?.name ?? veredicto.mercado}` : ''}
            </>
          )}
          {veredicto.tipo === 'sem-estoque' && <>Hoje nenhum mercado tem esse produto em estoque</>}
        </p>
      )}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <svg
          viewBox={`0 0 ${LARGURA} ${ALTURA}`}
          className="h-auto w-full"
          role="img"
          aria-label={`evolução do menor preço de ${diaCurto(dias[0])} a ${diaCurto(dias[dias.length - 1])}${
            serieDestaque ? `, com a linha de ${mercado(serieDestaque.marketId)?.name ?? serieDestaque.marketId} em destaque` : ''
          }`}
        >
          {linhasYVisiveis.map((v) => (
            <g key={v}>
              <line x1={MARGEM.esquerda} x2={LARGURA - MARGEM.direita} y1={y(v)} y2={y(v)} className="stroke-gray-200" />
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
          {veredicto !== null && (
            <g>
              <line
                x1={MARGEM.esquerda}
                x2={LARGURA - MARGEM.direita}
                y1={y(veredicto.menor)}
                y2={y(veredicto.menor)}
                stroke="#1e7e4a"
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
              <text x={MARGEM.esquerda + 4} y={y(veredicto.menor) - 5} className="fill-marca-700 text-[11px] font-semibold">
                menor {brl(veredicto.menor)}
              </text>
            </g>
          )}
          {veredicto !== null && veredicto.media !== null && (
            <g>
              <line
                x1={MARGEM.esquerda}
                x2={LARGURA - MARGEM.direita}
                y1={y(veredicto.media)}
                y2={y(veredicto.media)}
                stroke="#9ca3af"
                strokeWidth={1.5}
                strokeDasharray="2 3"
              />
              <text
                x={MARGEM.esquerda + 4}
                y={mediaAbaixo ? y(veredicto.media) + 14 : y(veredicto.media) - 5}
                className="fill-gray-500 text-[11px]"
              >
                média {brl(veredicto.media)}
              </text>
            </g>
          )}
          <path
            d={caminho(menor.valores)}
            fill="none"
            stroke={serieDestaque ? '#d1d5db' : '#219f5b'}
            strokeWidth={serieDestaque ? 2 : 3}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {serieDestaque !== null && (
            <path
              d={caminho(serieDestaque.valores)}
              fill="none"
              stroke={mercado(serieDestaque.marketId)?.cor ?? '#6b7280'}
              strokeWidth={3}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          )}
          {ultimoValor !== null && ultimoIndice >= 0 && (
            <text
              x={x(ultimoIndice) - 8}
              y={rotuloAcima ? y(ultimoValor) - 8 : y(ultimoValor) + 16}
              textAnchor="end"
              className="fill-gray-900 text-[12px] font-bold"
            >
              hoje {brl(ultimoValor)}
              {mercadoDoUltimo ? ` · ${mercado(mercadoDoUltimo)?.shortName ?? mercadoDoUltimo}` : ''}
            </text>
          )}
        </svg>
        <p className="mt-2 text-xs text-gray-400">toque num mercado na tabela abaixo para ver a linha dele no gráfico</p>
      </div>

      <div className="mt-3 overflow-x-auto rounded-xl border border-gray-200 bg-white">
        <table className="w-full text-left text-sm sm:min-w-[560px]">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
              <th className="px-2 py-2.5 sm:px-4">mercado</th>
              <th className="hidden px-2 py-2.5 sm:px-4 sm:table-cell">no começo</th>
              <th className="px-2 py-2.5 sm:px-4">agora</th>
              <th className="px-2 py-2.5 sm:px-4">menor</th>
              <th className="hidden px-2 py-2.5 sm:px-4 sm:table-cell">maior</th>
              <th className="px-2 py-2.5 sm:px-4 text-right">variação</th>
            </tr>
          </thead>
          <tbody>
            {series.map((s) => {
              const r = resumoDaSerie(s.valores)
              if (!r) return null
              const variacao = r.atual !== null ? r.atual - r.inicio : null
              const ativo = destaque === s.marketId
              return (
                <tr key={s.marketId} className={`${ativo ? 'bg-marca-50' : ''} border-b border-gray-50 last:border-0`}>
                  <td className="px-2 py-2.5 sm:px-4">
                    <button
                      type="button"
                      onClick={() => setDestaque(ativo ? null : s.marketId)}
                      aria-pressed={ativo}
                      className={`font-semibold ${ativo ? 'text-marca-700 underline' : 'text-gray-800'}`}
                    >
                      {mercado(s.marketId)?.name ?? s.marketId}
                    </button>
                  </td>
                  <td className="hidden px-2 py-2.5 sm:px-4 text-gray-600 sm:table-cell">{brl(r.inicio)}</td>
                  <td className="px-2 py-2.5 sm:px-4 font-bold text-gray-900">{r.atual !== null ? brl(r.atual) : 'sem estoque'}</td>
                  <td className="px-2 py-2.5 sm:px-4 text-gray-600">{brl(r.menor)}</td>
                  <td className="hidden px-2 py-2.5 sm:px-4 text-gray-600 sm:table-cell">{brl(r.maior)}</td>
                  <td
                    className={`px-2 py-2.5 sm:px-4 text-right font-semibold ${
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
        a linha é o menor preço do dia entre os mercados; um ponto por coleta diária, e o preço vale até a coleta seguinte.
        linha interrompida = sem estoque.
      </p>
    </section>
  )
}
