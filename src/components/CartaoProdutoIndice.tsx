'use client'

import { categories } from '../data'
import { emojiDoProduto } from '../emoji'
import type { ExibicaoItemIndice, ItemIndiceBusca } from '../indice-busca'
import { Link } from '../navegacao'
import { acharMarket, brl, dia, diaCurto, nomeDoPreco } from '../utils'
import AddToBasket from './AddToBasket'
import IconeComida from './IconeComida'
import { DetalheClube, SeloClube } from './PrecoClube'

export default function CartaoProdutoIndice({
  item,
  exibicao,
}: {
  item: ItemIndiceBusca
  exibicao: ExibicaoItemIndice
}) {
  const { destaque, menorComparacao, maiorComparacao, qtdMercados } = exibicao
  const categoria = categories.find((c) => c.id === item.categoryId)
  const clube = destaque?.clube ?? null
  const valor = destaque?.preco
  const dataIso = destaque?.coletadoEm ? destaque.coletadoEm.slice(0, 10) : ''

  return (
    <div
      data-produto-id={item.id}
      data-coleta={dataIso || undefined}
      className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-marca-300 hover:shadow-md"
    >
      <div className="flex items-start gap-3">
        <IconeComida emoji={emojiDoProduto(item.name, null, item.categoryId)} tamanho="md" />
        <div className="min-w-0">
          <Link
            to={`/produto/${item.id}`}
            className="[overflow-wrap:anywhere] text-sm font-semibold text-gray-900 hover:text-marca-700"
          >
            {item.name}
          </Link>
          <p className="mt-0.5 text-xs text-gray-500">
            {categoria && categoria.name !== 'Outros' ? `${categoria.name} · ` : ''}
            {item.unit}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-1 flex-wrap items-end justify-between gap-2">
        <div>
          {destaque && valor !== undefined ? (
            <>
              {clube && <SeloClube clube={clube} />}
              <p className="text-xl font-bold tabular-nums text-marca-800">{brl(valor)}</p>
              <p className="text-xs text-gray-500" title={`coletado em ${dia(destaque.coletadoEm)}`}>
                {acharMarket(destaque.marketId)?.shortName} · {nomeDoPreco(clube ? 'CLUB' : 'ONLINE')}
                {dataIso ? ` · ${diaCurto(destaque.coletadoEm)}` : ''}
              </p>
            </>
          ) : (
            <p className="text-sm text-gray-500">sem preço</p>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          <Link
            to={`/produto/${item.id}`}
            className="py-2.5 text-sm font-semibold text-marca-700 underline underline-offset-4"
          >
            comparar em {qtdMercados} {qtdMercados === 1 ? 'mercado' : 'mercados'}
          </Link>
          <AddToBasket productId={item.id} nome={item.name} />
        </div>
      </div>

      {destaque && clube && (
        <div className="mt-1">
          <DetalheClube clube={clube} normal={destaque.precoNormal} />
        </div>
      )}

      {valor !== undefined && menorComparacao && menorComparacao.preco < valor ? (
        <p className="mt-3 rounded-lg bg-amber-50 px-2.5 py-2 text-xs font-semibold text-amber-800">
          sai por {brl(menorComparacao.preco)} no {acharMarket(menorComparacao.marketId)?.shortName}
          {menorComparacao.temClube ? '' : ', sem precisar de clube'}
        </p>
      ) : (
        valor !== undefined &&
        maiorComparacao !== null &&
        maiorComparacao > valor && (
          <p className="mt-3 rounded-lg bg-marca-100 px-2.5 py-2 text-xs font-semibold text-marca-900">
            economize até {brl(maiorComparacao - valor)} escolhendo o mercado certo{clube ? ' e com o clube' : ''}
          </p>
        )
      )}
    </div>
  )
}
