'use client'

import { useState } from 'react'
import { Link } from '../navegacao'
import { categories, prices, products } from '../data'
import { agruparPorProduto, precosDisponiveis } from '../calculos'
import { AbasVerticais, SecaoVertical } from '../components/AbasVerticais'
import type { Aba } from '../components/AbasVerticais'
import ComDados from '../components/ComDados'
import FotoCategoria from '../components/FotoCategoria'
import { fotoDaCategoria } from '../resumo-home'
import type { ResumoFarmacias, ResumoPostos } from '../resumo-verticais'
import { brl, mediaValores } from '../utils'
import { BOMBAVEL, MEDIVEL, MERCAVEL } from '../verticais'
import { FaixaDasVerticais } from '../components/FotosDaPagina'

function CategoriasDeSupermercado() {
  const porProduto = agruparPorProduto(prices)
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {categories.map((cat) => {
        const produtosDaCat = products.filter((p) => p.categoryId === cat.id)
        const idsCat = produtosDaCat.map((p) => p.id)
        const ids = new Set(idsCat)
        const valores = prices.filter((pr) => ids.has(pr.productId) && pr.availability === 'IN_STOCK').map((pr) => pr.price)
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
                <h3 className="font-semibold text-gray-800">{cat.name}</h3>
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
  )
}

export default function Categorias({ postos, farmacias }: { postos: ResumoPostos; farmacias: ResumoFarmacias }) {
  const [aba, setAba] = useState<Aba>('todos')
  const mostra = (id: Aba) => aba === 'todos' || aba === id
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-bold text-gray-900">Categorias</h1>
        <p className="text-sm text-gray-500">
          como cada vertical organiza os preços: categorias dos supermercados, tipos de combustível e categorias de
          farmácia
        </p>
      </div>
      <FaixaDasVerticais />
      <AbasVerticais aba={aba} aoEscolher={setAba} />

      {mostra('mercavel') && (
        <SecaoVertical
          vertical={MERCAVEL}
          titulo="Categorias de supermercado"
          texto="cada produto tem uma categoria fixa aqui da plataforma, pra dar pra comparar mercados que organizam as prateleiras de jeitos diferentes"
        >
          <ComDados>
            <CategoriasDeSupermercado />
          </ComDados>
        </SecaoVertical>
      )}

      {mostra('bombavel') && (
        <SecaoVertical
          vertical={BOMBAVEL}
          titulo="Tipos de combustível"
          texto="menor preço e média entre os postos de Cascavel, pela pesquisa da ANP. O GLP é o botijão de 13 kg."
        >
          {postos.combustiveis.length === 0 ? (
            <p className="text-sm text-gray-500">sem preços de combustível por enquanto.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {postos.combustiveis.map((c) => (
                <Link
                  key={c.combustivel}
                  to="/bomba"
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-bomba-300 hover:shadow-md"
                >
                  <h3 className="font-semibold text-gray-800">{c.combustivel}</h3>
                  <span className="text-xs text-gray-400">{c.postos} postos</span>
                  <p className="mt-3 text-sm text-gray-600">
                    menor preço:{' '}
                    <span className="font-bold text-bomba-700">
                      {brl(c.menor)}
                      <span className="text-xs font-normal text-gray-500"> / {c.unidade}</span>
                    </span>
                  </p>
                  <p className="text-xs text-gray-500">média dos postos: {brl(c.media)}</p>
                </Link>
              ))}
            </div>
          )}
        </SecaoVertical>
      )}

      {mostra('medivel') && (
        <SecaoVertical
          vertical={MEDIVEL}
          titulo="Categorias de remédios e produtos de farmácia"
          texto="os sites das farmácias não trazem categorias iguais, então o Mercavel separa cada produto automaticamente, pelo nome e pela marca. Pode haver produto na categoria errada. Toque numa categoria para ver os preços."
        >
          {farmacias.categorias.length === 0 ? (
            <p className="text-sm text-gray-500">sem preços de farmácia por enquanto.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {farmacias.categorias.map((c) => (
                <Link
                  key={c.id}
                  to={`/medivel?categoria=${c.id}`}
                  className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-farma-300 hover:shadow-md"
                >
                  <h3 className="font-semibold text-gray-800">{c.nome}</h3>
                  <span className="text-xs text-gray-400">{c.produtos.toLocaleString('pt-BR')} produtos</span>
                  <p className="mt-1 text-xs text-gray-400">{c.descricao}</p>
                </Link>
              ))}
            </div>
          )}
        </SecaoVertical>
      )}
    </div>
  )
}
