'use client'

import { useState } from 'react'
import { deixarDeAcompanhar, mudarAlvo, situacaoDoPreco, useAcompanhados } from '../acompanhados'
import type { Acompanhado, Situacao } from '../acompanhados'
import AddToBasket from '../components/AddToBasket'
import FotoProduto from '../components/FotoProduto'
import { acharProduto } from '../data'
import { Link } from '../navegacao'
import { acharMarket, brl, diaCurto, precosDoProduto } from '../utils'

const ORDEM: Record<Situacao, number> = { baixou: 0, esperando: 1, subiu: 2, 'sem-preco': 3 }

function CampoDoAlvo({ item, nome }: { item: Acompanhado; nome: string }) {
  const [texto, setTexto] = useState(item.alvo === null ? '' : item.alvo.toFixed(2).replace('.', ','))
  function guardar() {
    const valor = Number(texto.replace(/\./g, '').replace(',', '.'))
    const alvo = texto.trim() && Number.isFinite(valor) && valor > 0 ? Math.round(valor * 100) / 100 : null
    setTexto(alvo === null ? '' : alvo.toFixed(2).replace('.', ','))
    mudarAlvo(item.productId, alvo)
  }
  return (
    <label className="flex items-center gap-2 text-sm text-gray-600">
      quero pagar até R$
      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={guardar}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        inputMode="decimal"
        aria-label={`quanto quer pagar em ${nome}`}
        placeholder="opcional"
        className="w-24 rounded-lg border border-gray-300 px-2 py-2 text-base tabular-nums"
      />
    </label>
  )
}

export default function Acompanhando() {
  const lista = useAcompanhados()
  const itens = lista
    .map((item) => {
      const produto = acharProduto(item.productId)
      const menor = produto ? precosDoProduto(produto.id)[0] : undefined
      return { item, produto, menor, situacao: situacaoDoPreco(item, menor?.price ?? null) }
    })
    .sort((a, b) => ORDEM[a.situacao] - ORDEM[b.situacao])
  const baixaram = itens.filter((i) => i.situacao === 'baixou').length

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Preços que você acompanha</h1>
        <p className="mt-1 max-w-2xl text-base text-gray-600">
          {lista.length === 0
            ? 'Marque um produto e, quando você voltar ao site, a gente mostra se ele ficou mais barato.'
            : baixaram === 0
              ? 'Nenhum chegou no preço ainda. Os preços são atualizados todo dia.'
              : baixaram === 1
                ? 'Um produto chegou no preço que você queria.'
                : `${baixaram} produtos chegaram no preço que você queria.`}
        </p>
      </div>

      {lista.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-600">
          <p>Abra a página de um produto e toque em &quot;acompanhar preço&quot;.</p>
          <Link to="/quedas" className="mt-3 inline-block py-2 font-semibold text-marca-700 underline">
            Ver o que baixou esta semana
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {itens.map(({ item, produto, menor, situacao }) => {
            const nome = produto?.name ?? 'Produto que saiu da base'
            const diferenca = menor ? Math.abs(menor.price - item.precoSalvo) : 0
            return (
              <li
                key={item.productId}
                className={'rounded-2xl border bg-white p-4 ' + (situacao === 'baixou' ? 'border-marca-500' : 'border-gray-200')}
              >
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
                  <div className="flex min-w-0 flex-1 basis-64 items-start gap-3">
                    {produto && <FotoProduto produto={produto} />}
                    <div className="min-w-0">
                      {produto ? (
                        <Link to={`/produto/${produto.id}`} className="[overflow-wrap:anywhere] text-sm font-semibold text-gray-900 hover:text-marca-700">
                          {nome}
                        </Link>
                      ) : (
                        <p className="text-sm font-semibold text-gray-500">{nome}</p>
                      )}
                      <p className="mt-1 text-xs text-gray-500">
                        estava {brl(item.precoSalvo)} em {diaCurto(item.desde)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    {menor ? (
                      <>
                        <p className="text-xl font-bold tabular-nums text-gray-900">{brl(menor.price)}</p>
                        <p className="text-xs text-gray-600">no {acharMarket(menor.marketId)?.shortName}</p>
                      </>
                    ) : (
                      <p className="text-sm text-gray-500">sem preço hoje</p>
                    )}
                    {menor && diferenca >= 0.01 && (
                      <p className={'text-sm font-semibold ' + (menor.price < item.precoSalvo ? 'text-marca-700' : 'text-amber-800')}>
                        {menor.price < item.precoSalvo ? 'baixou' : 'subiu'} {brl(diferenca)}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
                  <CampoDoAlvo item={item} nome={nome} />
                  <div className="flex items-center gap-2">
                    {menor && produto && <AddToBasket productId={produto.id} />}
                    <button
                      type="button"
                      onClick={() => deixarDeAcompanhar(item.productId)}
                      aria-label={`parar de acompanhar ${nome}`}
                      className="min-h-[44px] px-2 text-sm text-gray-600 underline hover:text-gray-900"
                    >
                      tirar
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <p className="text-xs text-gray-500">
        A lista fica só neste aparelho. O aviso aparece quando você abre o site: não mandamos mensagem nem pedimos contato.
        O preço mostrado é o menor da cidade sem contar clube.
      </p>
    </div>
  )
}
