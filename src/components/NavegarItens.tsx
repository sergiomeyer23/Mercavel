'use client'

import { useMemo, useState } from 'react'
import IconeComida from './IconeComida'
import { agruparPorTipo, buscarNaLista, lerBusca, melhoresPrecos, tamanhosDe, type GrupoDeTipo } from '../busca-lista'
import type { ItemCesta } from '../context/BasketContext'
import { categories, products } from '../data'
import { emojiDoProduto } from '../emoji'
import { idGenerico, rotuloDoTamanho, tamanhoDe } from '../generico'
import { acharMarket, brl, precoPorUnidade, precosDoProduto } from '../utils'

const MELHORES = 5
const CHIPS_DE_TIPO = 8
const CHIPS_DE_TAMANHO = 6

const menorPreco = (productId: string) => precosDoProduto(productId)[0]?.price

const chip = (ativo: boolean) =>
  `min-h-[44px] rounded-full border px-3 text-sm font-semibold ${
    ativo ? 'border-marca-700 bg-marca-600 text-white' : 'border-gray-300 bg-white text-gray-700 hover:border-marca-700'
  }`

// escolher um item pra lista: buscando ou navegando por categoria > tipo
export default function NavegarItens({ itens, adicionar }: { itens: ItemCesta[]; adicionar: (id: string) => void }) {
  const [busca, setBusca] = useState('')
  const [categoriaId, setCategoriaId] = useState<string | null>(null)
  const [tipoId, setTipoId] = useState<string | null>(null)
  // undefined = o tamanho mais comum; null = todos
  const [tamanho, setTamanho] = useState<string | null | undefined>(undefined)
  const [quantos, setQuantos] = useState(MELHORES)
  const [maisTipos, setMaisTipos] = useState(false)

  // a base já chegou quando a tela monta (ComDados), então dá pra montar uma vez só
  const emEstoque = useMemo(() => products.filter((p) => precosDoProduto(p.id).length > 0), [])
  const todos = useMemo(() => agruparPorTipo(emEstoque), [emEstoque])

  const { palavras, tamanho: tamanhoDigitado } = useMemo(() => lerBusca(busca), [busca])
  const buscando = palavras.join('').length >= 2
  const achados = useMemo(() => buscarNaLista(palavras, emEstoque), [palavras, emEstoque])

  const visiveis = buscando ? achados : todos.filter((g) => g.tipo.categoriaId === categoriaId)
  const ativo: GrupoDeTipo | undefined = visiveis.find((g) => g.tipo.id === tipoId) ?? (buscando ? visiveis[0] : undefined)

  function escolherTipo(id: string | null) {
    setTipoId(id)
    setTamanho(undefined)
    setQuantos(MELHORES)
  }

  const tamanhos = ativo ? tamanhosDe(ativo.produtos) : []
  const padrao =
    ativo?.tipo.nome === 'Outros'
      ? null
      : tamanhoDigitado && tamanhos.includes(tamanhoDigitado)
        ? tamanhoDigitado
        : (tamanhos[0] ?? null)
  const tamanhoAtivo = tamanho === undefined ? padrao : tamanho
  const ranking = ativo ? melhoresPrecos(ativo.produtos, menorPreco, tamanhoAtivo) : []
  const generico = ativo?.tipo.generico && tamanhoAtivo ? idGenerico(ativo.tipo.id, tamanhoAtivo) : null
  const precoGenerico = generico ? menorPreco(generico) : undefined
  const chipsDeTamanho = tamanhos.slice(0, CHIPS_DE_TAMANHO)
  if (tamanhoAtivo && !chipsDeTamanho.includes(tamanhoAtivo)) chipsDeTamanho.push(tamanhoAtivo)

  const botaoAdicionar = (id: string, nome: string) => (
    <button
      onClick={() => adicionar(id)}
      aria-label={`adicionar ${nome}`}
      className="min-h-[44px] shrink-0 rounded-lg border border-marca-700 px-3 text-sm font-semibold text-marca-700 hover:bg-marca-50"
    >
      {itens.some((i) => i.productId === id) ? '+1' : 'adicionar'}
    </button>
  )

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4">
      <label htmlFor="buscar-na-lista" className="text-sm font-bold text-gray-900">
        Adicionar item
      </label>
      <input
        id="buscar-na-lista"
        type="search"
        value={busca}
        onChange={(e) => {
          setBusca(e.target.value)
          setMaisTipos(false)
          escolherTipo(null)
        }}
        placeholder="ex: café, arroz 5kg, detergente..."
        className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2.5 text-base focus:border-marca-700 focus:ring-2 focus:ring-marca-300"
      />

      {buscando && achados.length === 0 && (
        <p className="mt-3 text-sm text-gray-500">
          nenhum produto em estoque com esse nome. Apague a busca pra navegar pelas categorias.
        </p>
      )}

      {buscando && achados.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="tipo">
          {(maisTipos ? achados : achados.slice(0, CHIPS_DE_TIPO)).map((g) => (
            <button
              key={g.tipo.id}
              aria-pressed={g === ativo}
              onClick={() => escolherTipo(g.tipo.id)}
              className={chip(g === ativo)}
            >
              {g.tipo.nome}
            </button>
          ))}
          {!maisTipos && achados.length > CHIPS_DE_TIPO && (
            <button onClick={() => setMaisTipos(true)} className="min-h-[44px] px-2 text-sm font-semibold text-gray-500 underline">
              mais {achados.length - CHIPS_DE_TIPO} tipos
            </button>
          )}
        </div>
      )}

      {!buscando && (
        <nav aria-label="categorias" className="mt-3">
          <p className="text-xs font-semibold text-gray-500">ou escolha pela categoria</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {categories
              .filter((c) => todos.some((g) => g.tipo.categoriaId === c.id))
              .map((c) => (
                <button
                  key={c.id}
                  aria-pressed={c.id === categoriaId}
                  onClick={() => {
                    setCategoriaId(c.id === categoriaId ? null : c.id)
                    escolherTipo(null)
                  }}
                  className={chip(c.id === categoriaId)}
                >
                  {c.name}
                </button>
              ))}
          </div>
          {categoriaId && !ativo && (
            <ul className="mt-3 grid grid-cols-2 gap-x-4 sm:grid-cols-3">
              {visiveis.map((g) => (
                <li key={g.tipo.id} className="border-b border-gray-100">
                  <button
                    onClick={() => escolherTipo(g.tipo.id)}
                    className="flex min-h-[44px] w-full items-center justify-between gap-2 py-1 text-left text-sm text-gray-800 hover:text-marca-700"
                  >
                    <span>{g.tipo.nome}</span>
                    <span className="text-xs text-gray-400">{g.produtos.length}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </nav>
      )}

      {ativo && (
        <section aria-label={ativo.tipo.nome} className="mt-4 border-t border-gray-100 pt-3">
          {!buscando && (
            <button onClick={() => escolherTipo(null)} className="min-h-[44px] text-sm font-semibold text-marca-700">
              ‹ {categories.find((c) => c.id === categoriaId)?.name}
            </button>
          )}
          <h2 className="text-base font-bold text-gray-900">{ativo.tipo.nome}</h2>

          {tamanhos.length > 1 && (
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="tamanho">
              {chipsDeTamanho.map((t) => (
                <button
                  key={t}
                  aria-pressed={t === tamanhoAtivo}
                  onClick={() => {
                    setTamanho(t)
                    setQuantos(MELHORES)
                  }}
                  className={chip(t === tamanhoAtivo)}
                >
                  {rotuloDoTamanho(t)}
                </button>
              ))}
              <button
                aria-pressed={tamanhoAtivo === null}
                onClick={() => {
                  setTamanho(null)
                  setQuantos(MELHORES)
                }}
                className={chip(tamanhoAtivo === null)}
              >
                todos
              </button>
            </div>
          )}

          {generico && precoGenerico !== undefined && (
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-marca-300 bg-marca-50 p-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-gray-900">
                  {ativo.tipo.nome} {rotuloDoTamanho(tamanhoAtivo!)}, qualquer marca
                </p>
                <p className="text-xs text-gray-600">usa o mais barato de cada mercado · a partir de {brl(precoGenerico)}</p>
              </div>
              <button
                onClick={() => adicionar(generico)}
                className="min-h-[44px] shrink-0 rounded-lg bg-marca-600 px-4 text-sm font-semibold text-white hover:bg-marca-700"
              >
                {itens.some((i) => i.productId === generico) ? '+1' : 'adicionar'}
              </button>
            </div>
          )}

          <p className="mt-3 text-xs text-gray-400">
            {ranking.length > quantos ? `os ${quantos} menores preços` : 'do menor preço pro maior'}
            {tamanhoAtivo === null && tamanhos.length > 1 ? ' por kg, litro ou unidade' : ''}
          </p>
          <ul className="divide-y divide-gray-100">
            {ranking.slice(0, quantos).map(({ produto, preco }) => {
              const mercado = acharMarket(precosDoProduto(produto.id)[0].marketId)
              const t = tamanhoDe(produto)
              const unitario = t && !t.endsWith('un') ? precoPorUnidade(preco, produto.quantity, produto.quantityUnit) : null
              return (
                <li key={produto.id} className="flex items-center gap-3 py-2.5">
                  <IconeComida emoji={emojiDoProduto(produto.name, produto.subcategory, produto.categoryId)} tamanho="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-800">{produto.name}</p>
                    <p className="text-xs text-gray-500">
                      <b className="text-sm text-gray-900">{brl(preco)}</b> no {mercado?.shortName}
                      {unitario ? ` · ${brl(unitario.valor)}/${unitario.rotulo}` : ''}
                    </p>
                  </div>
                  {botaoAdicionar(produto.id, produto.name)}
                </li>
              )
            })}
          </ul>
          {ranking.length > quantos && (
            <button onClick={() => setQuantos(quantos + 20)} className="min-h-[44px] w-full text-sm font-semibold text-marca-700">
              ver mais ({ranking.length - quantos})
            </button>
          )}
        </section>
      )}
    </div>
  )
}
