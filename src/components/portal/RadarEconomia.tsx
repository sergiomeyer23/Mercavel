import { Link } from '../../navegacao'
import type { RadarPortal } from '../../resumo-portal'
import { brl } from '../../utils'
import { IconeCesta } from './Icones'
import Sparkline from './Sparkline'

// "AUTO POSTO ESPELHO D'ÁGUA LTDA" -> "Auto Posto Espelho D'água Ltda": o CSV da ANP vem todo em maiúsculas
const titulo = (texto: string) => texto.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())

const miniCartao = 'block min-w-0 rounded-xl border border-white/10 bg-white/5 p-3.5 transition hover:bg-white/10'

// Cartão "Radar de Economia" da home. Tudo vem do radar calculado no build: o que não existe nos dados
// (economia sem mercados em comum, remédio sem 2 farmácias) não aparece, em vez de ser preenchido.
export default function RadarEconomia({ radar, atualizadoEm }: { radar: RadarPortal; atualizadoEm: string | null }) {
  const { economia, gasolina, remedio, serieGasolina } = radar
  const minimo = Math.min(...serieGasolina)
  const maximo = Math.max(...serieGasolina)

  return (
    <aside
      aria-labelledby="radar-titulo"
      className="rounded-2xl border border-white/10 bg-[#101d20]/95 p-4 shadow-xl backdrop-blur-md sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="radar-titulo" className="text-sm font-semibold text-white">
          Radar de Economia
        </h2>
        <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 text-[13px] font-semibold tracking-wide text-emerald-300">
          {atualizadoEm || 'Cascavel'}
        </span>
      </div>

      {economia && (
        <div className="mt-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm text-slate-300">Economia média</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="text-5xl font-bold leading-none tracking-tight text-emerald-300 tabular-nums sm:text-6xl">{economia.percentual}%</span>
            </p>
            <p className="mt-2 max-w-[16rem] text-sm leading-snug text-slate-300">
              ao comprar no mercado mais barato em vez do mais caro, em {economia.produtos.toLocaleString('pt-BR')} produtos
            </p>
          </div>
          {serieGasolina.length >= 3 && (
            <div className="w-24 shrink-0 text-right sm:w-32">
              <Sparkline
                valores={serieGasolina}
                descricao={`Gasolina comum, média por coleta da ANP: de ${brl(minimo)} a ${brl(maximo)}`}
                className="h-10 w-full"
              />
              <p className="mt-1 text-xs leading-tight text-slate-300">Gasolina comum, média por coleta (ANP)</p>
            </div>
          )}
        </div>
      )}

      {(gasolina || remedio) && (
        <div className={'mt-5 grid gap-3 ' + (gasolina && remedio ? 'sm:grid-cols-2' : '')}>
          {gasolina && (
            <Link to="/bomba" className={miniCartao}>
              <p className="text-sm text-slate-300 sm:min-h-10">Gasolina comum</p>
              <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-xl font-bold text-white tabular-nums">{brl(gasolina.preco)}</span>
                <span className="text-sm text-emerald-300">menor preço</span>
              </p>
              <p className="mt-0.5 text-sm text-slate-300">
                {brl(gasolina.media)} média · {gasolina.postos} postos
              </p>
              <p className={'mt-0.5 text-sm ' + (gasolina.velha ? 'font-semibold text-amber-300' : 'text-slate-300')}>
                coletado em {gasolina.coleta}
              </p>
              <p className="mt-1.5 break-words text-sm text-slate-200" title={titulo(gasolina.posto)}>
                {titulo(gasolina.posto)}
              </p>
            </Link>
          )}
          {remedio && (
            <Link to={`/medivel?q=${encodeURIComponent('dipirona')}`} className={miniCartao}>
              <p className="line-clamp-2 sm:min-h-10 text-sm text-slate-300" title={remedio.nome}>
                {remedio.nome}
              </p>
              <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5">
                <span className="text-xl font-bold text-white tabular-nums">{brl(remedio.preco)}</span>
                <span className="text-sm text-emerald-300">menor preço</span>
              </p>
              <p className="mt-0.5 text-sm text-slate-300">
                {brl(remedio.media)} média · {remedio.farmacias} farmácias
              </p>
              <p className="mt-1.5 break-words text-sm text-slate-200">{remedio.farmacia}</p>
            </Link>
          )}
        </div>
      )}

      <Link
        to="/supermercados"
        className="mt-4 flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-slate-200 hover:bg-white/10"
      >
        <IconeCesta className="h-4 w-4 shrink-0 text-emerald-300" />
        <span className="min-w-0 flex-1">
          Comparar preços de supermercado
        </span>
        <span aria-hidden="true">→</span>
      </Link>
    </aside>
  )
}
