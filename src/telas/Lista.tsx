'use client'

import { useMemo, useState } from 'react'
import { Link } from '../navegacao'
import IconeComida from '../components/IconeComida'
import MarketLogo from '../components/MarketLogo'
import { emojiDoProduto } from '../emoji'
import { acharProduto, categories, mercadosComPrecos, products } from '../data'
import { useCesta } from '../context/BasketContext'
import { agruparPorCategoria, limparPeguei, somaDoCarrinho, totaisPorMercado } from '../lista'
import { acharMarket, brl, precosDoProduto, semAcento } from '../utils'

// lista de compras que compara a cesta: a mesma cesta do site (localStorage,
// sem login), agrupada por categoria, com checkbox "já peguei" pra usar dentro
// do mercado e o total da lista em cada mercado
export default function Lista() {
  const { itens, qtdItens, adicionar, remover, mudarQtd } = useCesta()
  const [busca, setBusca] = useState('')
  // o "já peguei" mora no navegador, junto da cesta. A tela só aparece depois
  // que a base carrega no cliente (ComDados), então dá pra ler direto aqui
  const [peguei, setPeguei] = useState<ReadonlySet<string>>(() => {
    try {
      const salvo = localStorage.getItem('lista-peguei')
      return new Set(salvo ? limparPeguei(JSON.parse(salvo)) : [])
    } catch {
      return new Set()
    }
  })

  function alternarPeguei(productId: string) {
    setPeguei((atual) => {
      const novo = new Set(atual)
      if (novo.has(productId)) novo.delete(productId)
      else novo.add(productId)
      try {
        localStorage.setItem('lista-peguei', JSON.stringify([...novo]))
      } catch {
        // idem: sem gravar, continua na sessão
      }
      return novo
    })
  }

  const termo = semAcento(busca.trim())
  const achados = useMemo(() => {
    if (termo.length < 2) return []
    const palavras = termo.split(/\s+/)
    return products
      .filter((p) => {
        const nome = semAcento(p.name)
        return palavras.every((palavra) => nome.includes(palavra))
      })
      .slice(0, 12)
  }, [termo])

  const menorPreco = (productId: string) => precosDoProduto(productId)[0]?.price
  const carrinho = somaDoCarrinho(itens, peguei, menorPreco)
  const totalLista = somaDoCarrinho(itens, new Set(itens.map((i) => i.productId)), menorPreco)

  const totais = totaisPorMercado(
    itens,
    mercadosComPrecos.map((m) => m.id),
    (productId, marketId) => precosDoProduto(productId).find((p) => p.marketId === marketId)?.price,
  )
  const menorCompleto = totais.find((t) => t.completo)?.total

  const nomeCategoria = (productId: string) => {
    const produto = acharProduto(productId)
    return produto ? categories.find((c) => c.id === produto.categoryId)?.name : undefined
  }
  const grupos = agruparPorCategoria(itens, nomeCategoria)

  return (
    <div className="space-y-5 pb-24">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Lista de compras</h1>
        <p className="mt-0.5 text-sm text-gray-500">
          monta a lista e vê em qual mercado de Cascavel ela sai mais barata. Fica salva neste aparelho, sem login.
        </p>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <label htmlFor="buscar-na-lista" className="text-sm font-bold text-gray-900">
          Adicionar item
        </label>
        <input
          id="buscar-na-lista"
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="ex: arroz 5kg, leite, detergente..."
          className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base focus:border-marca-700 focus:ring-2 focus:ring-marca-300"
        />
        {termo.length >= 2 && achados.length === 0 && (
          <p className="mt-2 text-sm text-gray-500">nenhum produto coletado com esse nome.</p>
        )}
        {achados.length > 0 && (
          <ul className="mt-2 divide-y divide-gray-100">
            {achados.map((produto) => {
              const preco = menorPreco(produto.id)
              const naLista = itens.some((i) => i.productId === produto.id)
              return (
                <li key={produto.id} className="flex items-center gap-3 py-2.5">
                  <IconeComida
                    emoji={emojiDoProduto(produto.name, produto.subcategory, produto.categoryId)}
                    tamanho="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-800">{produto.name}</p>
                    <p className="text-xs text-gray-400">
                      {preco !== undefined ? `a partir de ${brl(preco)}` : 'preço não apurado'}
                    </p>
                  </div>
                  <button
                    onClick={() => adicionar(produto.id)}
                    className="min-h-[44px] shrink-0 rounded-lg bg-marca-600 px-3 text-sm font-semibold text-white hover:bg-marca-700"
                  >
                    {naLista ? '+1' : 'adicionar'}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {itens.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center">
          <p className="text-3xl">📝</p>
          <p className="mt-2 font-semibold text-gray-700">sua lista tá vazia</p>
          <p className="mt-1 text-sm text-gray-500">busca um produto aqui em cima pra começar</p>
        </div>
      ) : (
        <>
          <section aria-labelledby="total-por-mercado" className="rounded-xl border border-gray-200 bg-white p-4">
            <h2 id="total-por-mercado" className="text-sm font-bold text-gray-900">
              Total da lista em cada mercado
            </h2>
            <p className="mt-0.5 text-xs text-gray-400">
              {itens.length} produtos · {qtdItens} itens · só quem tem a lista completa ganha posição; total parcial
              não se compara
            </p>
            <ul className="mt-3 space-y-2">
              {totais.map((t, i) => {
                const mercado = acharMarket(t.marketId)
                if (!mercado) return null
                const ehMenor = t.completo && t.total === menorCompleto
                return (
                  <li
                    key={t.marketId}
                    className={`flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2.5 ${
                      ehMenor ? 'border-marca-300 bg-marca-50' : 'border-gray-200'
                    }`}
                  >
                    <span className="w-5 text-center text-sm font-bold text-gray-400">{t.completo ? i + 1 : '–'}</span>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/mercado/${mercado.slug}`}
                        className="flex items-center gap-2 text-sm font-semibold text-gray-800 hover:text-marca-700"
                      >
                        <MarketLogo mercado={mercado} tamanho="sm" />
                        {mercado.name}
                      </Link>
                      <p className="text-[11px] text-gray-400">
                        {t.completo
                          ? 'lista completa'
                          : `preço de ${t.comPreco} de ${t.totalProdutos} produtos`}
                      </p>
                    </div>
                    <div className="text-right">
                      {t.comPreco === 0 ? (
                        <span className="text-xs text-gray-400">sem preços</span>
                      ) : (
                        <>
                          <p className={`font-bold ${ehMenor ? 'text-marca-700' : t.completo ? 'text-gray-900' : 'text-gray-500'}`}>
                            {brl(t.total)}
                          </p>
                          {!t.completo && <p className="text-[11px] text-gray-400">total parcial</p>}
                          {t.completo && menorCompleto !== undefined && t.total > menorCompleto && (
                            <p className="text-[11px] text-gray-400">+{brl(t.total - menorCompleto)} que o menor</p>
                          )}
                        </>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>

          {grupos.map((grupo) => (
            <section key={grupo.categoria} aria-label={grupo.categoria}>
              <h2 className="rounded-t-xl bg-gray-200 px-4 py-2 text-sm font-semibold text-gray-700">
                {grupo.categoria}
              </h2>
              <ul className="divide-y divide-gray-100 rounded-b-xl border border-gray-200 bg-white">
                {grupo.itens.map((item) => {
                  const produto = acharProduto(item.productId)
                  if (!produto) return null
                  const preco = menorPreco(item.productId)
                  const mercado = precosDoProduto(item.productId)[0]
                  const marcado = peguei.has(item.productId)
                  return (
                    <li key={item.productId} className="flex items-center gap-3 px-4 py-3">
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={() => alternarPeguei(item.productId)}
                        aria-label={`já peguei ${produto.name}`}
                        className="h-6 w-6 shrink-0 accent-[#1e7e4a]"
                      />
                      <IconeComida
                        emoji={emojiDoProduto(produto.name, produto.subcategory, produto.categoryId)}
                        tamanho="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/produto/${produto.id}`}
                          className={`text-sm font-semibold hover:text-marca-700 ${
                            marcado ? 'text-gray-400 line-through' : 'text-gray-800'
                          }`}
                        >
                          {produto.name}
                        </Link>
                        <p className="text-xs text-gray-400">
                          {preco !== undefined
                            ? `${brl(preco)}${mercado ? ` no ${acharMarket(mercado.marketId)?.shortName ?? ''}` : ''} · ${brl(preco * item.qtd)}`
                            : 'preço não apurado'}
                        </p>
                        <button
                          onClick={() => remover(item.productId)}
                          className="text-xs font-semibold text-gray-500 underline"
                        >
                          remover
                        </button>
                      </div>
                      <div className="inline-flex shrink-0 items-center rounded-lg border border-gray-300">
                        <button
                          onClick={() => mudarQtd(item.productId, item.qtd - 1)}
                          aria-label={`diminuir ${produto.name}`}
                          className="min-h-[44px] px-3 text-sm font-bold text-gray-500 hover:text-marca-700"
                        >
                          −
                        </button>
                        <span className="w-7 text-center text-sm font-semibold">{item.qtd}</span>
                        <button
                          onClick={() => mudarQtd(item.productId, item.qtd + 1)}
                          aria-label={`aumentar ${produto.name}`}
                          className="min-h-[44px] px-3 text-sm font-bold text-gray-500 hover:text-marca-700"
                        >
                          +
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}

          <p className="text-xs text-gray-400">
            os totais usam o preço normal coletado nos sites dos mercados, sem desconto de clube. Item marcado como
            &quot;preço não apurado&quot; fica fora da conta. Na{' '}
            <Link to="/cesta" className="font-semibold text-marca-700 underline">
              cesta
            </Link>{' '}
            dá pra dividir a compra entre mercados e compartilhar a lista.
          </p>
        </>
      )}

      {itens.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-marca-200 bg-marca-100">
          <div className="mx-auto grid max-w-5xl grid-cols-2 gap-2 px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-gray-600">
                Total da lista ({itens.length}){totalLista.marcadosSemPreco > 0 ? ' · parcial' : ''}
              </p>
              <p className="text-lg font-bold text-gray-900">{brl(totalLista.total)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold text-gray-600">
                Carrinho ({carrinho.marcados} pegos){carrinho.marcadosSemPreco > 0 ? ' · parcial' : ''}
              </p>
              <p className="text-lg font-bold text-gray-900">{brl(carrinho.total)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
