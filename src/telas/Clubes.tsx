'use client'

import { useState } from 'react'
import { Link, useSearchParams } from '../navegacao'
import AddToBasket from '../components/AddToBasket'
import Chip from '../components/Chip'
import FotoProduto from '../components/FotoProduto'
import { BotaoMais, useLimite } from '../components/GradeProdutos'
import MarketLogo from '../components/MarketLogo'
import { DetalheClube, SeloClube } from '../components/PrecoClube'
import { precoEfetivo } from '../calculos'
import { agruparPorClube, clubesSemOferta, ordenarOfertas } from '../clubes'
import type { GrupoDeClube, OfertaDeClube, OrdemDeClube } from '../clubes'
import { categories, pricesByProduct, products } from '../data'
import { acharMarket, brl, diaCurto, semAcento } from '../utils'

// na visão geral cada clube mostra só o começo da lista; escolhendo um clube aparecem todos
const RESUMO = 8

const ORDENS: { ordem: OrdemDeClube; texto: string }[] = [
  { ordem: 'desconto', texto: 'maior desconto' },
  { ordem: 'menor', texto: 'menor preço' },
  { ordem: 'vence', texto: 'vence antes' },
  { ordem: 'nome', texto: 'a-z' },
]

const ofertasNoTexto = (n: number) => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'oferta' : 'ofertas'}`

function CartaoDaOferta({ oferta }: { oferta: OfertaDeClube }) {
  const { produto, preco, clube, desconto, maisBarato } = oferta
  const porcento = Math.floor(desconto * 100)
  return (
    <li className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <FotoProduto produto={produto} />
        <div className="min-w-0">
          <Link to={`/produto/${produto.id}`} className="[overflow-wrap:anywhere] text-sm font-semibold text-gray-900 hover:text-marca-700">
            {produto.name}
          </Link>
          <p className="mt-0.5 text-xs text-gray-500">{produto.unit}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-1 items-end justify-between gap-2">
        <div>
          <SeloClube clube={clube} />
          <p className="text-xl font-bold tabular-nums text-marca-800">
            {brl(clube.price)}{' '}
            {porcento > 0 && <span className="text-xs font-semibold text-violet-700">-{porcento}%</span>}
          </p>
        </div>
        <AddToBasket productId={produto.id} />
      </div>
      <div className="mt-1">
        <DetalheClube clube={clube} normal={preco.price} />
      </div>
      {maisBarato && (
        <p className="mt-3 rounded-lg bg-amber-50 px-2.5 py-2 text-xs font-semibold text-amber-800">
          sai por {brl(precoEfetivo(maisBarato))} no {acharMarket(maisBarato.marketId)?.shortName}
          {maisBarato.club ? `, com ${maisBarato.club.name}` : ', sem precisar de clube'}
        </p>
      )}
    </li>
  )
}

function SecaoDoClube({ grupo, inteiro, chave, onVerTodas }: {
  grupo: GrupoDeClube
  inteiro: boolean
  chave: string
  onVerTodas: () => void
}) {
  const { visiveis, restam, maisUm } = useLimite(grupo.ofertas, chave)
  const mercado = acharMarket(grupo.marketId)
  const lista = inteiro ? visiveis : grupo.ofertas.slice(0, RESUMO)
  return (
    <section aria-labelledby={`clube-${grupo.slug}`}>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1">
        {mercado && <MarketLogo mercado={mercado} tamanho="md" />}
        <div>
          <h2 id={`clube-${grupo.slug}`} className="text-lg font-bold text-gray-900">{grupo.nome}</h2>
          <p className="text-xs text-gray-500">{mercado?.name} · {ofertasNoTexto(grupo.ofertas.length)}</p>
        </div>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {lista.map((o) => <CartaoDaOferta key={o.produto.id} oferta={o} />)}
      </ul>
      {inteiro ? (
        <BotaoMais restam={restam} onClick={maisUm} />
      ) : (
        grupo.ofertas.length > RESUMO && (
          <button type="button" onClick={onVerTodas} className="mt-3 py-1 text-sm font-semibold text-marca-700 hover:underline">
            ver as {ofertasNoTexto(grupo.ofertas.length)} do {grupo.nome} →
          </button>
        )
      )}
    </section>
  )
}

function ClubesSemOferta({ grupos }: { grupos: GrupoDeClube[] }) {
  const faltam = clubesSemOferta(grupos)
  if (faltam.length === 0) return null
  return (
    <aside aria-labelledby="clubes-sem-oferta" className="rounded-xl border border-gray-200 bg-white p-4">
      <h2 id="clubes-sem-oferta" className="text-sm font-bold text-gray-900">Clubes sem preço publicado hoje</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2">
        {faltam.map((c) => {
          const mercado = acharMarket(c.marketId)
          return (
            <li key={c.nome} className="flex items-start gap-3">
              {mercado && <MarketLogo mercado={mercado} tamanho="md" />}
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-900">
                  {c.nome} <span className="font-normal text-gray-500">· {mercado?.shortName}</span>
                </p>
                <p className="text-xs text-gray-600">{c.semOferta}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </aside>
  )
}

export default function Clubes() {
  const [params, setParams] = useSearchParams()
  const [busca, setBusca] = useState('')
  const grupos = agruparPorClube(products, (id) => pricesByProduct.get(id))

  const escolhido = grupos.find((g) => g.slug === params.get('clube'))
  const ordem = ORDENS.find((o) => o.ordem === params.get('ordem'))?.ordem ?? 'desconto'
  const categoria = params.get('cat') ?? 'todas'

  // o endereço guarda o clube e os filtros, pra dar pra compartilhar a lista
  function mudar(chave: string, valor: string, padrao: string, replace = true) {
    const novo = new URLSearchParams(params)
    if (valor === padrao) novo.delete(chave)
    else novo.set(chave, valor)
    setParams(novo, { replace })
  }
  const escolherClube = (slug: string) => mudar('clube', slug, 'todos', false)

  const doClube = escolhido ? [escolhido] : grupos
  const idsDasCategorias = new Set(doClube.flatMap((g) => g.ofertas.map((o) => o.produto.categoryId)))
  const palavras = semAcento(busca.trim()).split(/\s+/).filter(Boolean)
  const filtrados = doClube
    .map((g) => ({
      ...g,
      ofertas: ordenarOfertas(
        g.ofertas.filter(({ produto }) => {
          const texto = semAcento(`${produto.name} ${produto.brand}`)
          return (categoria === 'todas' || produto.categoryId === categoria) && palavras.every((p) => texto.includes(p))
        }),
        ordem,
      ),
    }))
    .filter((g) => g.ofertas.length > 0)

  const botaoDeClube = (ativo: boolean) =>
    'flex h-full w-full items-center gap-3 rounded-xl border p-3 text-left transition ' +
    (ativo ? 'border-violet-500 bg-violet-50' : 'border-gray-200 bg-white hover:border-violet-300')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Preços de clube em Cascavel</h1>
        <p className="mt-1 text-sm text-gray-500">
          Só o que cada mercado cobra de quem é cadastrado no clube de vantagens dele. Quem não é cadastrado paga o valor
          marcado como sem clube.
        </p>
      </div>

      {grupos.length === 0 ? (
        <>
          <p className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
            nenhum mercado tem preço de clube publicado agora
          </p>
          <ClubesSemOferta grupos={grupos} />
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5" role="group" aria-label="escolher o clube">
            <button type="button" aria-pressed={!escolhido} onClick={() => escolherClube('todos')} className={botaoDeClube(!escolhido) + ' col-span-2 lg:col-span-1'}>
              <span>
                <span className="block text-sm font-bold text-gray-900">Todos os clubes</span>
                <span className="block text-xs text-gray-500">
                  {ofertasNoTexto(grupos.reduce((total, g) => total + g.ofertas.length, 0))}
                </span>
              </span>
            </button>
            {grupos.map((g) => {
              const validades = new Set(g.ofertas.map((o) => o.clube.until))
              const unica = validades.size === 1 ? g.ofertas[0].clube.until : null
              return (
                <button key={g.slug} type="button" aria-pressed={escolhido === g} onClick={() => escolherClube(g.slug)} className={botaoDeClube(escolhido === g)}>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-gray-900">{g.nome}</span>
                    <span className="block text-xs text-gray-500">{acharMarket(g.marketId)?.shortName}</span>
                    <span className="block text-xs text-gray-500">
                      {ofertasNoTexto(g.ofertas.length)}
                      {unica ? ` · até ${diaCurto(unica)}` : ''}
                      {validades.size > 1 ? ' · validades variadas' : ''}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>

          <ClubesSemOferta grupos={grupos} />

          <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                aria-label="procurar nos preços de clube"
                placeholder="procurar nos preços de clube..."
                className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-base focus:border-marca-700 focus:ring-2 focus:ring-marca-300"
              />
              <select
                value={categoria}
                onChange={(e) => mudar('cat', e.target.value, 'todas')}
                aria-label="categoria"
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-base"
              >
                <option value="todas">todas as categorias</option>
                {categories
                  .filter((c) => idsDasCategorias.has(c.id) || c.id === categoria)
                  .map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="ordenar">
              {ORDENS.map((o) => (
                <Chip key={o.ordem} ativo={ordem === o.ordem} onClick={() => mudar('ordem', o.ordem, 'desconto')}>
                  {o.texto}
                </Chip>
              ))}
            </div>
          </div>

          {filtrados.length === 0 && (
            <p className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-500">
              nenhum preço de clube com esse filtro
            </p>
          )}
          {filtrados.map((g) => (
            <SecaoDoClube
              key={g.slug}
              grupo={g}
              inteiro={!!escolhido}
              chave={`${g.slug}|${ordem}|${categoria}|${busca}`}
              onVerTodas={() => {
                escolherClube(g.slug)
                window.scrollTo(0, 0)
              }}
            />
          ))}
        </>
      )}

      <p className="text-xs text-gray-400">
        Só entra preço que o mercado publica sem pedir login, de produto vendido em pelo menos dois mercados.
      </p>
    </div>
  )
}
