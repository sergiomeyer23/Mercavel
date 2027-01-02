'use client'

import { useEffect, useState } from 'react'
import { Link, Navigate, useParams } from '../navegacao'
import { acharProduto, carregarDados, categories, dadosProntos, products, temPrecoDeLoja } from '../data'
import Chip from '../components/Chip'
import MarketLogo from '../components/MarketLogo'
import AddToBasket from '../components/AddToBasket'
import AvisarErroDoItem from '../components/AvisarErroDoItem'
import CompartilharAchado from '../components/CompartilharAchado'
import { linkAvisarErroDoItem } from '../contato'
import { URL_MERCAVEL, linkAchadoProduto } from '../compartilhar'
import FotoProduto from '../components/FotoProduto'
import TabelaNutricional from '../components/TabelaNutricional'
import VisualizadorFoto from '../components/VisualizadorFoto'
import NaoEncontrada from './NaoEncontrada'
import EnviosDoProduto from '../colaboracao/EnviosDoProduto'
import HistoricoPrecos from '../components/HistoricoPrecos'
import type { Price, PriceType, Product } from '../types'
import {
  acharMarket,
  brl,
  corDoPreco,
  dataHora,
  idadeDoPreco,
  nomeDoPreco,
  precoPorUnidade,
  precoVelho,
  precosDoProduto,
  precosDoProdutoComClube,
} from '../utils'
import { clubeDoPreco, precoEfetivo, precosComClube, precosDisponiveis } from '../calculos'
import { DetalheClube, FiltroClube, SeloClube } from '../components/PrecoClube'
import { useModoClube } from '../modo-clube'

interface ProdutoProps {
  produtoInicial?: Product
  precosIniciais?: Price[]
  relacionadosIniciais?: Product[]
}

export default function Produto({ produtoInicial, precosIniciais, relacionadosIniciais }: ProdutoProps = {}) {
  const { id } = useParams()
  const produto = produtoInicial ?? acharProduto(id)
  // filtro por tipo de preço, porque preço online não é o mesmo preço da loja física
  const [tipo, setTipo] = useState<'todos' | PriceType>('todos')
  const [modoClube, setModoClube] = useModoClube()
  // foto aberta em tela cheia
  const [fotoAberta, setFotoAberta] = useState(false)

  // hidrata a base completa em segundo plano para cesta/busca sem bloquear o SSR da página do produto
  useEffect(() => {
    if (!dadosProntos()) void carregarDados()
  }, [])

  if (!produto) return <NaoEncontrada />
  // link antigo, de antes do nome mudar no mercado: leva pro endereço atual
  if (!produtoInicial && produto.id !== id) return <Navigate to={`/produto/${produto.id}`} replace />

  const tipoFiltro = tipo === 'todos' ? undefined : tipo
  const disponiveis = precosIniciais ? precosDisponiveis(precosIniciais, tipoFiltro) : precosDoProduto(produto.id, tipoFiltro)
  // o filtro de clube só vale aqui se algum mercado tem preço de clube desse produto
  const temClube = disponiveis.some((p) => p.club)
  const modo = temClube ? modoClube : 'todos'
  // ordem: do menor pro maior preço que a pessoa pode pagar (com o clube, se tiver)
  const precos = precosIniciais ? precosComClube(precosIniciais, modo, tipoFiltro) : precosDoProdutoComClube(produto.id, modo, tipoFiltro)
  const menor = precos.length > 0 ? precoEfetivo(precos[0], modo) : null
  const maior = precos.length > 0 ? precoEfetivo(precos[precos.length - 1], modo) : null
  const clubeDoMenor = precos.length > 0 ? clubeDoPreco(precos[0], modo) : null
  const menorSemClube = disponiveis[0]
  const unidadeRotulo = precoPorUnidade(1, produto.quantity, produto.quantityUnit)?.rotulo
  const categoria = categories.find((c) => c.id === produto.categoryId)
  // um link por mercado pra ver o produto lá no site dele (a ficha completa, se tiver, está lá)
  const linksPorMercado = [...new Map(precos.filter((p) => p.sourceUrl).map((p) => [p.marketId, p])).values()]
  // parecidos: mesma subcategoria (ou categoria, se não tiver), dando preferência a quem tem 2+ mercados
  const relacionados =
    relacionadosIniciais ??
    products
      .filter((p) =>
        p.id !== produto.id && (produto.subcategory ? p.subcategory === produto.subcategory : p.categoryId === produto.categoryId),
      )
      .map((p) => ({ p, n: precosDoProduto(p.id).length }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 8)
      .map((x) => x.p)

  return (
    <div className="space-y-6">
      <p className="text-xs text-gray-400">
        <Link to="/" className="hover:text-marca-700">início</Link>
        {' / '}
        <Link to="/categorias" className="hover:text-marca-700">categorias</Link>
        {categoria && (
          <>
            {' / '}
            <Link to={`/categoria/${categoria.slug}`} className="hover:text-marca-700">
              {categoria.name}
            </Link>
          </>
        )}
      </p>

      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-4">
            {produto.imageUrl ? (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setFotoAberta(true)}
                  aria-label={`Ampliar foto de ${produto.name}`}
                  title="Clique para ampliar"
                  className="cursor-zoom-in rounded-2xl transition hover:ring-2 hover:ring-marca-400"
                >
                  <FotoProduto produto={produto} tamanho="lg" />
                </button>
                <p className="mt-1 text-[11px] text-gray-400">clique para ampliar</p>
              </div>
            ) : (
              <FotoProduto produto={produto} tamanho="lg" />
            )}
            <div>
              <h1 className="text-xl font-bold text-gray-900">{produto.name}</h1>
              <p className="mt-1 text-sm text-gray-500">
                {categoria?.name} · {produto.unit}
              </p>
            </div>
          </div>
          <AddToBasket productId={produto.id} nome={produto.name} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg bg-marca-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-marca-700">menor preço</p>
            <p className="text-lg font-bold text-marca-700">{menor !== null ? brl(menor) : '—'}</p>
            {clubeDoMenor && (
              <>
                <SeloClube clube={clubeDoMenor} />
                <p className="mt-1 text-xs text-gray-600">
                  sem clube: {brl(menorSemClube.price)} no {acharMarket(menorSemClube.marketId)?.shortName}
                </p>
              </>
            )}
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-gray-400">maior preço</p>
            <p className="text-lg font-bold text-gray-800">{maior !== null ? brl(maior) : '—'}</p>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-gray-400">diferença</p>
            <p className="text-base font-semibold text-gray-600">
              {menor !== null && maior !== null ? brl(maior - menor) : '—'}
            </p>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <p className="text-[11px] font-semibold uppercase text-gray-400">mercados</p>
            <p className="text-base font-semibold text-gray-600">{precos.length}</p>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <h2 className="text-lg font-bold text-gray-900">Detalhes do produto</h2>
        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div className="flex gap-2">
            <dt className="text-gray-400">marca</dt>
            <dd className="font-semibold text-gray-800">{produto.brand || '—'}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-gray-400">categoria</dt>
            <dd className="font-semibold text-gray-800">{categoria?.name ?? '—'}</dd>
          </div>
          {produto.subcategory && (
            <div className="flex gap-2">
              <dt className="text-gray-400">subcategoria</dt>
              <dd className="font-semibold text-gray-800">{produto.subcategory}</dd>
            </div>
          )}
          <div className="flex gap-2">
            <dt className="text-gray-400">embalagem</dt>
            <dd className="font-semibold text-gray-800">{produto.unit}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="text-gray-400">código de barras</dt>
            <dd className="font-semibold text-gray-800">{produto.ean ?? '—'}</dd>
          </div>
          {linksPorMercado.length > 0 && (
            <div className="flex gap-2">
              <dt className="text-gray-400">ver no site do mercado</dt>
              <dd className="font-semibold text-gray-800">
                {linksPorMercado.map((p, i) => (
                  <span key={p.marketId}>
                    {i > 0 && ' · '}
                    <a href={p.sourceUrl ?? undefined} target="_blank" rel="noreferrer" className="hover:text-marca-700 hover:underline">
                      {acharMarket(p.marketId)?.name ?? p.marketId}
                    </a>
                  </span>
                ))}
              </dd>
            </div>
          )}
        </dl>
        {produto.description && <p className="mt-3 text-sm leading-relaxed text-gray-600">{produto.description}</p>}
        {!produto.description && (
          <p className="mt-3 text-xs text-gray-400">
            os mercados não publicam ficha técnica desse produto — a descrição completa, se tiver, está na página dele no site do mercado.
          </p>
        )}
      </div>

      <TabelaNutricional ean={produto.ean} categoria={produto.categoryId} />

      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-gray-900">Preço em cada supermercado</h2>
          {precos.length > 0 && (
            <AvisarErroDoItem
              item={produto.name}
              href={linkAvisarErroDoItem({
                item: produto.name,
                url: `${URL_MERCAVEL}/produto/${produto.id}`,
                precoMostrado: precos
                  .map((p) => `${acharMarket(p.marketId)?.shortName ?? p.marketId} ${brl(p.price)}${p.club ? ` (${brl(p.club.price)} no ${p.club.name})` : ''}`)
                  .join(', '),
              })}
            />
          )}
          {precos.length > 0 && (
            <CompartilharAchado
              cor="marca"
              nome={produto.name}
              produtoId={produto.id}
              href={linkAchadoProduto({
                id: produto.id,
                nome: produto.name,
                menor: {
                  mercado: acharMarket(precos[0].marketId)?.shortName ?? precos[0].marketId,
                  preco: precoEfetivo(precos[0], modo),
                  dataColeta: precos[0].collectedAt,
                  ...(clubeDoMenor ? { clube: clubeDoMenor.name, precoNormal: precos[0].price } : {}),
                },
                maior:
                  precos.length > 1
                    ? {
                        mercado:
                          acharMarket(precos[precos.length - 1].marketId)?.shortName ?? precos[precos.length - 1].marketId,
                        preco: precoEfetivo(precos[precos.length - 1], modo),
                      }
                    : undefined,
              })}
            />
          )}
          {temPrecoDeLoja && (
            <div className="flex gap-1.5">
              {(['todos', 'ONLINE', 'PHYSICAL'] as const).map((t) => (
                <Chip key={t} onClick={() => setTipo(t)} ativo={tipo === t}>
                  {t === 'todos' ? 'todos os tipos' : nomeDoPreco(t)}
                </Chip>
              ))}
            </div>
          )}
        </div>

        {temClube && (
          <div className="mb-3">
            <FiltroClube modo={modo} onMudar={setModoClube} disponivel={temClube} />
          </div>
        )}

        {precos.length === 0 ? (
          <p className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
            nenhum preço encontrado com esse filtro
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
            <table className="w-full text-left text-sm sm:min-w-[760px]">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                  <th className="px-4 py-2.5">mercado</th>
                  <th className="px-4 py-2.5">preço</th>
                  <th className="hidden px-4 py-2.5 sm:table-cell">por {unidadeRotulo ?? 'unidade'}</th>
                  <th className="hidden px-4 py-2.5 sm:table-cell">tipo</th>
                  <th className="hidden px-4 py-2.5 sm:table-cell">fonte</th>
                  <th className="hidden px-4 py-2.5 sm:table-cell">coletado em</th>
                  <th className="hidden px-4 py-2.5 text-right sm:table-cell">diferença</th>
                </tr>
              </thead>
              <tbody>
                {precos.map((p) => {
                  const mercado = acharMarket(p.marketId)
                  const clube = clubeDoPreco(p, modo)
                  const valor = precoEfetivo(p, modo)
                  const tipoMostrado = clube ? 'CLUB' : p.priceType
                  const dif = menor !== null ? valor - menor : 0
                  return (
                    <tr key={p.id} className={valor === menor ? 'bg-marca-50' : ''}>
                      <td className="px-4 py-2.5 font-semibold text-gray-800">
                        {mercado ? (
                          <Link
                            to={`/mercado/${mercado.slug}`}
                            className="flex items-center gap-2 hover:text-marca-700"
                          >
                            <MarketLogo mercado={mercado} tamanho="sm" />
                            {mercado.name}
                          </Link>
                        ) : (
                          p.marketId
                        )}
                        {p.marketProductName && (
                          <p className="mt-0.5 text-[11px] font-normal text-gray-400">{p.marketProductName}</p>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-bold text-gray-900">
                        {brl(valor)} {clube && <SeloClube clube={clube} />}
                        {clube && <DetalheClube clube={clube} normal={p.price} />}
                        {/* no celular as outras colunas viram linhas aqui, pra data não ficar escondida */}
                        <div className="mt-1 space-y-0.5 text-[11px] font-normal text-gray-500 sm:hidden">
                          <p suppressHydrationWarning className={precoVelho(p.collectedAt) ? 'font-semibold text-amber-700' : ''}>
                            coletado {dataHora(p.collectedAt)} ({idadeDoPreco(p.collectedAt)})
                          </p>
                          <p>
                            {nomeDoPreco(tipoMostrado)} ·{' '}
                            {p.sourceUrl ? (
                              <a href={p.sourceUrl} target="_blank" rel="noreferrer" className="underline">
                                {p.source}
                              </a>
                            ) : (
                              p.source
                            )}
                          </p>
                          <p>
                            {(() => {
                              const u = precoPorUnidade(valor, produto.quantity, produto.quantityUnit)
                              return u ? `${brl(u.valor)}/${u.rotulo} · ` : ''
                            })()}
                            {dif === 0 ? 'menor preço' : `+${brl(dif)}`}
                          </p>
                        </div>
                      </td>
                      <td className="hidden px-4 py-2.5 text-gray-500 sm:table-cell">
                        {(() => {
                          const u = precoPorUnidade(valor, produto.quantity, produto.quantityUnit)
                          return u ? `${brl(u.valor)}/${u.rotulo}` : '—'
                        })()}
                      </td>
                      <td className="hidden px-4 py-2.5 sm:table-cell">
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${corDoPreco(tipoMostrado)}`}>
                          {nomeDoPreco(tipoMostrado)}
                        </span>
                      </td>
                      <td className="hidden px-4 py-2.5 text-gray-500 sm:table-cell">
                        {p.sourceUrl ? (
                          <a
                            href={p.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:text-marca-700 hover:underline"
                          >
                            {p.source}
                          </a>
                        ) : (
                          p.source
                        )}
                      </td>
                      <td className="hidden px-4 py-2.5 text-gray-500 sm:table-cell">
                        {dataHora(p.collectedAt)}
                        <span
                          suppressHydrationWarning
                          className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                            precoVelho(p.collectedAt) ? 'bg-amber-100 text-amber-700' : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          {idadeDoPreco(p.collectedAt)}
                        </span>
                      </td>
                      <td className="hidden px-4 py-2.5 text-right text-gray-500 sm:table-cell">
                        {dif === 0 ? <span className="font-semibold text-marca-700">{clube ? 'menor preço, com clube' : 'menor preço'}</span> : `+${brl(dif)}`}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-gray-400">
          preços coletados nos sites e encartes dos mercados (preço de clube só vale pra quem é cadastrado no programa do mercado; nem todo mercado publica o dele) · podem mudar a qualquer momento · preços com mais de 7 dias aparecem em destaque
        </p>
      </div>

      <div>
        <HistoricoPrecos produtoId={produto.id} />
        {temClube && <p className="mt-2 text-xs text-gray-400">o histórico acompanha o preço normal, sem clube.</p>}
      </div>

      <EnviosDoProduto produtoId={produto.id} />

      {relacionados.length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-bold text-gray-900">parecidos com este</h2>
          <div className="flex flex-wrap gap-2">
            {relacionados.map((p) => (
              <Link
                key={p.id}
                to={`/produto/${p.id}`}
                className="rounded-full border border-gray-300 bg-white px-3 py-1 text-xs text-gray-600 hover:border-marca-400"
              >
                {p.name}
              </Link>
            ))}
          </div>
        </div>
      )}

      {fotoAberta && produto.imageUrl && (
        <VisualizadorFoto imagem={produto.imageUrl} nome={produto.name} onFechar={() => setFotoAberta(false)} />
      )}
    </div>
  )
}
