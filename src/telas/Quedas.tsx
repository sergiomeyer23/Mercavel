'use client'

import { useState } from 'react'
import { Link } from '../navegacao'
import AddToBasket from '../components/AddToBasket'
import EspacoPatrocinado from '../components/EspacoPatrocinado'
import FotoProduto from '../components/FotoProduto'
import { BotaoMais, useLimite } from '../components/GradeProdutos'
import MarketLogo from '../components/MarketLogo'
import { linkWhatsAppTexto, textoListaDaSemana } from '../compartilhar'
import { categories } from '../data'
import { DIAS_DA_QUEDA, DIAS_MINIMOS, QUEDA_MINIMA, listaDaSemana } from '../quedas'
import type { Queda } from '../quedas'
import { acharMarket, brl, diaCurto } from '../utils'

const nomeDoMercado = (id: string) => acharMarket(id)?.shortName ?? id

function CartaoDaQueda({ queda }: { queda: Queda }) {
  const { produto, marketId, antes, agora, desde, diasVistos, maisBarato } = queda
  const mercado = acharMarket(marketId)
  return (
    <li className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <FotoProduto produto={produto} />
        <div className="min-w-0">
          <Link to={`/produto/${produto.id}`} className="[overflow-wrap:anywhere] text-sm font-semibold text-gray-900 hover:text-marca-700">
            {produto.name}
          </Link>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-600">
            {mercado && <MarketLogo mercado={mercado} tamanho="sm" />}
            {nomeDoMercado(marketId)}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-1 items-end justify-between gap-2">
        <p>
          <span className="block text-sm tabular-nums text-gray-500">
            antes <s>{brl(antes)}</s>
          </span>
          <span className="text-xl font-bold tabular-nums text-marca-800">{brl(agora)}</span>{' '}
          <span className="text-sm font-semibold text-marca-700">-{Math.floor(queda.queda * 100)}%</span>
        </p>
        <AddToBasket productId={produto.id} />
      </div>
      <p className="mt-2 text-xs text-gray-500">
        menor preço em {diasVistos} dias, desde {diaCurto(desde)}
      </p>
      {maisBarato && (
        <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-2 text-xs font-semibold text-amber-800">
          mesmo assim, sai por {brl(maisBarato.preco)} no {nomeDoMercado(maisBarato.marketId)}
        </p>
      )}
    </li>
  )
}

function ListaDaSemana({ quedas, hoje }: { quedas: Queda[]; hoje: string }) {
  const [copiado, setCopiado] = useState<'sim' | 'erro' | null>(null)
  const lista = listaDaSemana(quedas)
  const texto = textoListaDaSemana(lista, nomeDoMercado, hoje)
  if (!texto) return null

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto)
      setCopiado('sim')
    } catch {
      setCopiado('erro')
    }
  }

  return (
    <section aria-labelledby="lista-da-semana" className="rounded-2xl border border-marca-200 bg-marca-50 p-5">
      <h2 id="lista-da-semana" className="text-lg font-bold text-gray-900">
        {lista.length === 1 ? 'O destaque' : `Os ${lista.length} destaques`} da semana
      </h2>
      <p className="mt-1 text-sm text-gray-600">Pronto para mandar no grupo da família. Só entra o que está mais barato na cidade.</p>
      <ol className="mt-3 space-y-1.5 text-sm text-gray-800">
        {lista.map((q, i) => (
          <li key={`${q.produto.id}-${q.marketId}`} className="flex gap-2">
            <span className="w-5 shrink-0 text-right tabular-nums text-gray-500">{i + 1}.</span>
            <span>
              {q.produto.name}: <strong className="tabular-nums">{brl(q.agora)}</strong> no {nomeDoMercado(q.marketId)}{' '}
              <span className="whitespace-nowrap text-gray-500">(antes {brl(q.antes)})</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a
          href={linkWhatsAppTexto(texto)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg bg-marca-700 px-4 py-3 text-sm font-semibold text-white hover:bg-marca-800"
        >
          Mandar no WhatsApp<span className="sr-only"> (abre em outra aba)</span>
        </a>
        <button
          type="button"
          onClick={copiar}
          className="rounded-lg border border-marca-300 bg-white px-4 py-3 text-sm font-semibold text-marca-800 hover:border-marca-500"
        >
          Copiar a lista
        </button>
        <p role="status" className="text-sm text-gray-600">
          {copiado === 'sim' ? 'Lista copiada.' : copiado === 'erro' ? 'O navegador não deixou copiar. Use o botão do WhatsApp.' : ''}
        </p>
      </div>
    </section>
  )
}

export default function Quedas({ quedas, aparentes, hoje }: { quedas: Queda[]; aparentes: number; hoje: string }) {
  const [mercado, setMercado] = useState('')
  const [categoria, setCategoria] = useState('')
  const filtradas = quedas.filter(
    (q) => (!mercado || q.marketId === mercado) && (!categoria || q.produto.categoryId === categoria),
  )
  const { visiveis, restam, maisUm } = useLimite(filtradas, `${mercado}|${categoria}`, 24)
  const contagem = (chave: (q: Queda) => string) => {
    const total = new Map<string, number>()
    for (const q of quedas) total.set(chave(q), (total.get(chave(q)) ?? 0) + 1)
    return total
  }
  const porMercado = contagem((q) => q.marketId)
  const porCategoria = contagem((q) => q.produto.categoryId)
  const minima = Math.round(QUEDA_MINIMA * 100)
  const seletor = 'min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 py-2 text-base'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-balance text-2xl font-bold tracking-tight text-gray-900">Baixou de verdade</h1>
        <p className="mt-1 max-w-2xl text-pretty text-base text-gray-600">
          {quedas.length > 0
            ? aparentes > quedas.length
              ? `Esta semana, ${aparentes.toLocaleString('pt-BR')} preços caíram ${minima}% ou mais nos mercados de Cascavel. Só ${quedas.length.toLocaleString('pt-BR')} ficaram mais baratos do que já eram.`
              : `Esta semana, ${quedas.length.toLocaleString('pt-BR')} preços ficaram ${minima}% mais baratos, ou mais, do que já eram.`
            : 'O que ficou mais barato de verdade nos mercados de Cascavel.'}
        </p>
        <details className="mt-2 max-w-2xl text-sm text-gray-600">
          <summary className="cursor-pointer py-1 font-semibold text-marca-700">Como a gente separa</summary>
          <p className="mt-1">
            Comparamos o preço de hoje com o menor preço que o mesmo mercado cobrou antes desta semana, em até 30 dias de
            coleta. Fica de fora a promoção que só desfaz um aumento, a que vai e volta no mesmo valor e o produto com menos
            de {DIAS_MINIMOS} dias de histórico. A queda tem que ter começado nos últimos {DIAS_DA_QUEDA} dias. Preço de
            clube não entra.
          </p>
        </details>
      </div>

      <EspacoPatrocinado lugar="quedas" />

      {quedas.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-600">
          Nenhum preço baixou de verdade nesta semana. A lista muda todo dia, depois da coleta.
        </p>
      ) : (
        <>
          <ListaDaSemana quedas={quedas} hoje={hoje} />

          <section aria-labelledby="todas-as-quedas" className="space-y-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 id="todas-as-quedas" className="text-lg font-bold text-gray-900">
                Todas as quedas ({filtradas.length.toLocaleString('pt-BR')})
              </h2>
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                <select aria-label="mercado" value={mercado} onChange={(e) => setMercado(e.target.value)} className={seletor}>
                  <option value="">todos os mercados</option>
                  {[...porMercado].map(([id, n]) => (
                    <option key={id} value={id}>{nomeDoMercado(id)} ({n})</option>
                  ))}
                </select>
                <select aria-label="categoria" value={categoria} onChange={(e) => setCategoria(e.target.value)} className={seletor}>
                  <option value="">todas as categorias</option>
                  {categories.filter((c) => porCategoria.has(c.id)).map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({porCategoria.get(c.id)})</option>
                  ))}
                </select>
              </div>
            </div>
            {filtradas.length === 0 && (
              <p className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-600">
                Nenhuma queda com esse filtro.
              </p>
            )}
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visiveis.map((q) => <CartaoDaQueda key={`${q.produto.id}-${q.marketId}`} queda={q} />)}
            </ul>
            <BotaoMais restam={restam} onClick={maisUm} />
          </section>
        </>
      )}

      <p className="text-xs text-gray-500">
        Preços dos sites dos mercados, coletados até {diaCurto(hoje)}. Podem mudar na loja física.
      </p>
    </div>
  )
}
