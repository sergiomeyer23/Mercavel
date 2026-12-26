'use client'

import { useState } from 'react'
import { subtotalGondolaItem } from '../../gondola/calculos'
import {
  formatarQuantidadeUnidade,
  nomeDoSetor,
  rotuloPorUnidade,
  SETORES_MERCADO,
  UNIDADES_ITEM,
} from '../../gondola/setores'
import { LIMITES_COMPRA } from '../../gondola/tipos'
import type { ItemListaGenerica, SetorMercadoId, UnidadeItem } from '../../gondola/tipos'
import { urlCompararItem } from '../../lista-unificada'
import { Link } from '../../navegacao'
import { brl } from '../../utils'
import { IconeLupa } from '../portal/Icones'

interface Props {
  item: ItemListaGenerica
  textoPreco: string
  mostrarTagSetor: boolean
  onAlternarPego: (id: string) => void
  onAlterarQuantidade: (id: string, delta: number) => void
  onAlterarPreco: (id: string, texto: string) => void
  onAlternarModoPreco: (id: string) => void
  onSalvarEdicao: (
    id: string,
    dados: { nome: string; quantidade: number; unidade: UnidadeItem; setor: SetorMercadoId },
  ) => void
  onRemover: (id: string) => void
}

export default function ItemListaCard({
  item,
  textoPreco,
  mostrarTagSetor,
  onAlternarPego,
  onAlterarQuantidade,
  onAlterarPreco,
  onAlternarModoPreco,
  onSalvarEdicao,
  onRemover,
}: Props) {
  const [editando, setEditando] = useState(false)
  const [nomeEdicao, setNomeEdicao] = useState(item.nome)
  const [qtdEdicao, setQtdEdicao] = useState(String(item.quantidade))
  const [unidadeEdicao, setUnidadeEdicao] = useState<UnidadeItem>(item.unidade ?? 'un')
  const [setorEdicao, setSetorEdicao] = useState<SetorMercadoId>(item.setor ?? 'geral')

  const subtotal = subtotalGondolaItem(item)
  const unidadeAtual: UnidadeItem = item.unidade ?? 'un'
  const setorAtual: SetorMercadoId = item.setor ?? 'geral'

  function abrirEdicao() {
    setNomeEdicao(item.nome)
    setQtdEdicao(String(item.quantidade).replace('.', ','))
    setUnidadeEdicao(unidadeAtual)
    setSetorEdicao(setorAtual)
    setEditando(true)
  }

  function confirmarEdicao() {
    const nomeLimpo = nomeEdicao.trim().slice(0, LIMITES_COMPRA.maxNomeItem)
    if (!nomeLimpo) return
    const qtdNum = Number(qtdEdicao.replace(',', '.'))
    onSalvarEdicao(item.id, {
      nome: nomeLimpo,
      quantidade: Number.isFinite(qtdNum) && qtdNum > 0 ? qtdNum : item.quantidade,
      unidade: unidadeEdicao,
      setor: setorEdicao,
    })
    setEditando(false)
  }

  return (
    <li
      className={`rounded-2xl border p-3.5 shadow-sm transition ${
        item.pego ? 'border-marca-300 bg-marca-50/50' : 'border-slate-200 bg-white'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <label className="flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-xl hover:bg-slate-100">
          <input
            type="checkbox"
            checked={item.pego}
            onChange={() => onAlternarPego(item.id)}
            aria-label={`Marcar ${item.nome} como pego`}
            className="h-6 w-6 accent-[#2fbf71]"
          />
        </label>

        <div className="min-w-0 flex-1 pt-0.5">
          {editando ? (
            <div className="space-y-2.5 rounded-xl border border-marca-200 bg-slate-50/80 p-3">
              <div>
                <label htmlFor={`editar-nome-${item.id}`} className="block text-xs font-semibold text-slate-600">
                  Nome do produto
                </label>
                <input
                  id={`editar-nome-${item.id}`}
                  type="text"
                  value={nomeEdicao}
                  onChange={(e) => setNomeEdicao(e.target.value)}
                  maxLength={LIMITES_COMPRA.maxNomeItem}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-tinta-900 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <div>
                  <label htmlFor={`editar-qtd-${item.id}`} className="block text-xs font-semibold text-slate-600">
                    Qtd
                  </label>
                  <input
                    id={`editar-qtd-${item.id}`}
                    type="text"
                    inputMode="decimal"
                    value={qtdEdicao}
                    onChange={(e) => setQtdEdicao(e.target.value)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm tabular-nums text-tinta-900 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                  />
                </div>

                <div>
                  <label htmlFor={`editar-un-${item.id}`} className="block text-xs font-semibold text-slate-600">
                    Unidade
                  </label>
                  <select
                    id={`editar-un-${item.id}`}
                    value={unidadeEdicao}
                    onChange={(e) => setUnidadeEdicao(e.target.value as UnidadeItem)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm text-tinta-900 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                  >
                    {UNIDADES_ITEM.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.rotuloSelect}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor={`editar-setor-${item.id}`} className="block text-xs font-semibold text-slate-600">
                    Categoria
                  </label>
                  <select
                    id={`editar-setor-${item.id}`}
                    value={setorEdicao}
                    onChange={(e) => setSetorEdicao(e.target.value as SetorMercadoId)}
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm text-tinta-900 focus:border-marca-500 focus:outline-none focus:ring-2 focus:ring-marca-200"
                  >
                    {SETORES_MERCADO.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={confirmarEdicao}
                  className="min-h-[44px] rounded-xl bg-marca-500 px-4 text-xs font-bold text-tinta-900 hover:bg-marca-400"
                >
                  Salvar item
                </button>
                <button
                  type="button"
                  onClick={() => setEditando(false)}
                  className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-slate-400"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p
                    className={`break-words text-base font-bold leading-snug ${
                      item.pego ? 'text-slate-500 line-through' : 'text-tinta-900'
                    }`}
                  >
                    {item.nome}
                  </p>
                  {(mostrarTagSetor || (item.precoAnterior !== undefined && item.precoAnterior !== null)) && (
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      {mostrarTagSetor && (
                        <span className="rounded-md bg-marca-50 px-1.5 py-0.5 font-semibold text-marca-900">
                          {nomeDoSetor(setorAtual)}
                        </span>
                      )}
                      {item.precoAnterior !== undefined && item.precoAnterior !== null && (
                        <span>Última compra: {brl(item.precoAnterior)}</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="-mr-2 -mt-2 flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={abrirEdicao}
                    aria-label={`Editar ${item.nome}`}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl px-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-tinta-900"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemover(item.id)}
                    aria-label={`Remover ${item.nome}`}
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-sm font-semibold text-slate-500 hover:bg-slate-100 hover:text-red-700"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {/* Stepper de quantidade com unidade */}
                <div className="inline-flex items-center rounded-xl border border-slate-300 bg-white">
                  <button
                    type="button"
                    onClick={() => onAlterarQuantidade(item.id, -1)}
                    aria-label={`Diminuir quantidade de ${item.nome}`}
                    className="min-h-[44px] min-w-[40px] px-2 text-base font-bold text-slate-600 hover:text-marca-700"
                  >
                    −
                  </button>
                  <span className="min-w-[3.25rem] px-1.5 text-center text-sm font-bold tabular-nums text-tinta-900">
                    {formatarQuantidadeUnidade(item.quantidade, unidadeAtual)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAlterarQuantidade(item.id, 1)}
                    aria-label={`Aumentar quantidade de ${item.nome}`}
                    className="min-h-[44px] min-w-[40px] px-2 text-base font-bold text-slate-600 hover:text-marca-700"
                  >
                    +
                  </button>
                </div>

                {/* Preço visto na gôndola */}
                <div className="flex min-w-[124px] flex-1 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 focus-within:border-marca-500 focus-within:ring-2 focus-within:ring-marca-200 sm:max-w-[180px]">
                  <span className="text-xs font-semibold text-slate-500">R$</span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={textoPreco}
                    onChange={(e) => onAlterarPreco(item.id, e.target.value)}
                    aria-label={`Preço na gôndola de ${item.nome}`}
                    placeholder="Preço gôndola"
                    className="min-h-[44px] w-full min-w-0 bg-transparent text-sm font-semibold tabular-nums text-tinta-900 placeholder:font-normal placeholder:text-slate-400 focus:outline-none"
                  />
                </div>

                {item.quantidade !== 1 && (
                  <button
                    type="button"
                    onClick={() => onAlternarModoPreco(item.id)}
                    className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:border-marca-500"
                  >
                    {item.modoPreco === 'unitario' ? `por ${rotuloPorUnidade(unidadeAtual)}` : 'total do item'}
                  </button>
                )}

                {item.precoGondola !== null && item.quantidade !== 1 && (
                  <span className="ml-auto text-sm font-bold tabular-nums text-marca-800">
                    = {brl(subtotal)}
                  </span>
                )}

                {urlCompararItem(item.nome) && (
                  <Link
                    to={urlCompararItem(item.nome)}
                    aria-label={`Comparar preço de ${item.nome} nos mercados`}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:border-marca-500 hover:bg-marca-50 hover:text-marca-800"
                  >
                    <IconeLupa className="h-3.5 w-3.5 shrink-0" />
                    <span>Comparar preço</span>
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </li>
  )
}
