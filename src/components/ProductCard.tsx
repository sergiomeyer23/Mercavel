import { Link } from '../navegacao'
import { categories } from '../data'
import { clubeDoPreco, precoEfetivo, precosComClube } from '../calculos'
import { pricesByProduct } from '../data'
import { useHoje, useModoClube } from '../modo-clube'
import type { Price, Product } from '../types'
import { acharMarket, brl, nomeDoPreco } from '../utils'
import AddToBasket from './AddToBasket'
import FotoProduto from './FotoProduto'
import { DetalheClube, SeloClube } from './PrecoClube'

// precos: a home passa os do resumo do build, sem a base carregada
export default function ProductCard({ produto, precos: dados }: { produto: Product; precos?: Price[] }) {
  const [modo] = useModoClube()
  const hoje = useHoje()
  // os dados da home vêm prontos do build: a oferta de clube pode ter vencido depois dele
  const lista = (dados ?? pricesByProduct.get(produto.id))?.map((p) =>
    hoje && p.club?.until && p.club.until < hoje ? { ...p, club: undefined } : p,
  )
  // "só clube" escolhe qual preço vai em destaque, mas a comparação continua sendo com todos os mercados
  const modoDaComparacao = modo === 'sem-clube' ? modo : 'todos'
  const precos = precosComClube(lista, modoDaComparacao)
  const destaque = modo === 'so-clube' ? (precosComClube(lista, modo)[0] ?? precos[0]) : precos[0]
  const clube = destaque && clubeDoPreco(destaque, modo)
  const valor = destaque && precoEfetivo(destaque, modo)
  const menor = precos[0] && precoEfetivo(precos[0], modoDaComparacao)
  const maior = precos.length > 0 ? precoEfetivo(precos[precos.length - 1], modoDaComparacao) : undefined
  const categoria = categories.find((c) => c.id === produto.categoryId)

  return (
    <div className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-marca-300 hover:shadow-md">
      <div className="flex items-start gap-3">
        <FotoProduto produto={produto} />
        <div className="min-w-0">
          <Link to={`/produto/${produto.id}`} className="[overflow-wrap:anywhere] text-sm font-semibold text-gray-900 hover:text-marca-700">
            {produto.name}
          </Link>
          <p className="mt-0.5 text-xs text-gray-500">
            {categoria && categoria.name !== 'Outros' ? `${categoria.name} · ` : ''}
            {produto.unit}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-1 flex-wrap items-end justify-between gap-2">
        <div>
          {destaque && valor !== undefined ? (
            <>
              {clube && <SeloClube clube={clube} />}
              <p className="text-xl font-bold tabular-nums text-marca-800">{brl(valor)}</p>
              <p className="text-xs text-gray-500">
                {acharMarket(destaque.marketId)?.shortName} · {nomeDoPreco(clube ? 'CLUB' : destaque.priceType)}
              </p>
            </>
          ) : (
            <p className="text-sm text-gray-500">sem preço</p>
          )}
        </div>
        <div className="flex flex-col items-end gap-2">
          <Link to={`/produto/${produto.id}`} className="py-2.5 text-sm font-semibold text-marca-700 underline underline-offset-4">
            comparar em {precos.length} {precos.length === 1 ? 'mercado' : 'mercados'}
          </Link>
          <AddToBasket productId={produto.id} nome={produto.name} />
        </div>
      </div>

      {destaque && clube && (
        <div className="mt-1">
          <DetalheClube clube={clube} normal={destaque.price} />
        </div>
      )}

      {valor !== undefined && menor !== undefined && menor < valor ? (
        <p className="mt-3 rounded-lg bg-amber-50 px-2.5 py-2 text-xs font-semibold text-amber-800">
          sai por {brl(menor)} no {acharMarket(precos[0].marketId)?.shortName}
          {precos[0].club ? '' : ', sem precisar de clube'}
        </p>
      ) : (
        valor !== undefined &&
        maior !== undefined &&
        maior > valor && (
          <p className="mt-3 rounded-lg bg-marca-100 px-2.5 py-2 text-xs font-semibold text-marca-900">
            economize até {brl(maior - valor)} escolhendo o mercado certo{clube ? ' e com o clube' : ''}
          </p>
        )
      )}
    </div>
  )
}
