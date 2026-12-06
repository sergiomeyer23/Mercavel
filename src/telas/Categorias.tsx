'use client'

import { Link } from '../navegacao'
import { categories, prices, products } from '../data'
import { agruparPorProduto, precosDisponiveis } from '../calculos'
import FotoCategoria from '../components/FotoCategoria'
import { fotoDaCategoria } from '../resumo-home'
import { brl, mediaValores } from '../utils'

export default function Categorias() {
  const porProduto = agruparPorProduto(prices)
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-900">Categorias</h1>
      <p className="text-sm text-gray-500">
        cada produto tem uma categoria fixa aqui da plataforma, pra dar pra comparar mercados que organizam as
        prateleiras de jeitos diferentes
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {categories.map((cat) => {
          const produtosDaCat = products.filter((p) => p.categoryId === cat.id)
          const idsCat = produtosDaCat.map((p) => p.id)
          const ids = new Set(idsCat)
          const valores = prices
            .filter((pr) => ids.has(pr.productId) && pr.availability === 'IN_STOCK')
            .map((pr) => pr.price)
          const media = mediaValores(valores)
          const foto = fotoDaCategoria(cat.id, produtosDaCat, (id) => precosDisponiveis(porProduto.get(id)))
          return (
            <Link
              key={cat.id}
              to={`/categoria/${cat.slug}`}
              className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-marca-300 hover:shadow-md"
            >
              <div className="flex items-center gap-3">
                <FotoCategoria imageUrl={foto} categoriaId={cat.id} />
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold text-gray-800">{cat.name}</h2>
                  <span className="text-xs text-gray-400">{idsCat.length} produtos</span>
                </div>
              </div>
              <p className="mt-1 text-xs text-gray-400">{cat.description}</p>
              <p className="mt-3 text-sm text-gray-600">
                preço médio: <span className="font-bold text-marca-700">{media !== null ? brl(media) : '—'}</span>
              </p>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
