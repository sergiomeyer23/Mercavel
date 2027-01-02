import { formatarCentavos, formatarDataColeta, rotuloQuantidade } from '../../mavi/cliente'
import type { DivisaoCard, LinhaCard, TotalMercadoCard } from '../../mavi/contratos'
import { FonteDoPreco } from './FonteDoPreco'
import type { CardTotais } from './tipos-painel'

const TITULO = 'text-sm font-extrabold uppercase tracking-wide text-slate-600'

function rotuloLimpo(rotulo: string): string {
  return rotulo.replace(/\s*\((mais barato de cada mercado|o mais barato[^)]*)\)\s*/i, ' ').trim()
}

export function ComparacaoDaLista({ linhas, totais }: { linhas: LinhaCard[]; totais: CardTotais }) {
  const semEscolha = linhas.filter((l) => l.estado === 'ambiguo' || l.estado === 'nao_encontrado').length

  return (
    <section
      aria-label="Comparação de preços da lista"
      className="rounded-[20px] border border-mavi-borda bg-white p-4 shadow-sm"
    >
      {semEscolha > 0 && (
        <p className="mb-3 text-xs text-slate-600">
          {semEscolha} {semEscolha === 1 ? 'item ainda precisa' : 'itens ainda precisam'} da sua escolha; a
          comparação entra como parcial até resolver.
        </p>
      )}
      <h4 className={TITULO}>Menor preço de cada item</h4>
      <ul className="mt-3 flex flex-col gap-2">
        {linhas
          .filter((linha) => linha.menorOferta || linha.ofertasPorKg.length > 0)
          .map((linha) => (
            <MenorPrecoDaLinha key={linha.linhaId} linha={linha} />
          ))}
      </ul>

      <h4 className={`mt-5 ${TITULO}`}>Total da lista por mercado</h4>
      {totais.divisao && <DivisaoEmDois divisao={totais.divisao} />}
      {totais.completos.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {totais.completos.map((total, indice) => (
            <TotalCompleto key={total.mercadoId} total={total} maisBarato={indice === 0} />
          ))}
        </ul>
      )}
      {totais.incompletos.length > 0 && (
        <>
          <p className="mt-4 text-xs font-bold uppercase tracking-wide text-slate-500">
            Falta item nestes mercados
          </p>
          <ul className="mt-2 flex flex-col gap-2">
            {totais.incompletos.map((total) => (
              <TotalIncompleto key={total.mercadoId} total={total} />
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function MenorPrecoDaLinha({ linha }: { linha: LinhaCard }) {
  return (
    <li className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
      <p className="text-sm font-bold leading-snug text-mavi-texto">
        {rotuloLimpo(linha.rotulo)} · {rotuloQuantidade(linha.quantidadeCompra, linha.unidadeCompra)}
      </p>
      {linha.menorOferta && (
        <>
          <p className="mt-1 text-sm text-slate-700">
            <strong className="text-mavi-texto">{formatarCentavos(linha.menorOferta.precoCentavos)}</strong> no{' '}
            {linha.menorOferta.mercadoNome}
          </p>
          <FonteDoPreco oferta={linha.menorOferta} />
        </>
      )}
      {linha.ofertasPorKg.slice(0, 1).map((oferta) => (
        <p key={oferta.mercadoId} className="mt-1 text-sm text-slate-700">
          <strong className="text-mavi-texto">{formatarCentavos(oferta.subtotalCentavos)}</strong> no{' '}
          {oferta.mercadoNome} ({formatarCentavos(oferta.precoKgCentavos)}/kg)
          <span className="block text-xs text-slate-600">
            Fonte: {oferta.fonte} · coletado em {formatarDataColeta(oferta.coletadoEm)}
          </span>
        </p>
      ))}
    </li>
  )
}

function DivisaoEmDois({ divisao }: { divisao: DivisaoCard }) {
  return (
    <div className="mt-3 rounded-2xl border border-mavi-borda bg-mavi-suave p-4">
      <p className="text-sm font-bold text-mavi-escuro">
        Dividindo em dois mercados você economiza {formatarCentavos(divisao.economiaCentavos)} (
        {divisao.economiaPct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%)
      </p>
      <ul className="mt-2 text-sm text-slate-700">
        {divisao.compras.map((compra) => (
          <li key={compra.mercadoId} className="flex justify-between gap-3 py-0.5">
            <span>{compra.mercadoNome}</span>
            <strong>{formatarCentavos(compra.totalCentavos)}</strong>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-slate-600">
        Contra {formatarCentavos(divisao.mercadoUnicoTotalCentavos)} no {divisao.mercadoUnicoNome}. Coleta mais
        antiga: {formatarDataColeta(divisao.dataMaisAntiga)}.
      </p>
    </div>
  )
}

function TotalCompleto({ total, maisBarato }: { total: TotalMercadoCard; maisBarato: boolean }) {
  return (
    <li
      className={`rounded-2xl border p-3.5 ${maisBarato ? 'border-mavi-primario bg-mavi-suave' : 'border-slate-200 bg-white'}`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-bold text-mavi-texto">
          {maisBarato ? 'Mais barato: ' : ''}
          {total.mercadoNome}
        </span>
        <strong className="text-lg text-mavi-texto">{formatarCentavos(total.totalCentavos)}</strong>
      </div>
      <p className="mt-1 text-xs text-slate-600">
        Lista completa · coleta mais antiga em {formatarDataColeta(total.dataMaisAntiga)}
        {total.coletaAntiga ? ' (coleta antiga)' : ''}
        {total.usaClube ? ' · com preço de clube' : ''}
      </p>
    </li>
  )
}

function TotalIncompleto({ total }: { total: TotalMercadoCard }) {
  return (
    <li className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold text-slate-700">{total.mercadoNome}</span>
        <strong className="text-slate-700">{formatarCentavos(total.totalCentavos)}</strong>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-slate-600">
        {total.itensComPreco} de {total.totalItens} itens · faltando:{' '}
        {total.faltantes.map((f) => f.rotulo).join(', ')} · coleta mais antiga em{' '}
        {formatarDataColeta(total.dataMaisAntiga)}
      </p>
    </li>
  )
}
