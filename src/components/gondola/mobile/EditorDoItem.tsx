'use client'

import { useRef } from 'react'
import { aceitaDecimal } from '../../../gondola/lista-mobile-regras'
import type { PrecoDaLinha } from '../../../gondola/lista-mobile-regras'
import { SETORES_MERCADO, UNIDADES_ITEM } from '../../../gondola/setores'
import type { ItemListaGenerica, SetorMercadoId, UnidadeItem } from '../../../gondola/tipos'
import { urlCompararItem } from '../../../lista-unificada'
import { Link } from '../../../navegacao'
import { brl, dia } from '../../../utils'
import { CampoPreco, CampoQuantidade } from './CamposDoItem'
import { IconeEtiqueta, IconeLixeira } from './IconesDaLista'
import type { AcoesDaLinha } from './LinhaDoItem'
import { useEditorVisivel } from './use-editor-visivel'

interface PropsDoEditor {
  item: ItemListaGenerica
  preco: PrecoDaLinha
  acoes: AcoesDaLinha
}

const SELETOR =
  'h-11 w-full min-w-0 rounded-xl border border-mavi-borda bg-white px-2 text-sm font-medium text-mavi-texto'
const ACAO =
  'flex min-h-[44px] items-center gap-1 whitespace-nowrap text-sm font-semibold max-[379px]:text-[13px]'

export function EditorDoItem({ item, preco, acoes }: PropsDoEditor) {
  const editorRef = useRef<HTMLDivElement>(null)
  useEditorVisivel(editorRef)

  function trocarUnidade(unidade: UnidadeItem) {
    acoes.aoMudar(item.id, (atual) => {
      // 1,5 kg virando "un" não existe: a quantidade acompanha a unidade nova.
      const quantidade = aceitaDecimal(unidade) ? atual.quantidade : Math.max(1, Math.round(atual.quantidade))
      return { ...atual, unidade, quantidade }
    })
  }

  return (
    <div ref={editorRef} data-editor-do-item="" className="lista-editor">
      <div className="grid grid-cols-2 gap-3">
        <CampoQuantidade item={item} aoMudar={acoes.aoMudar} />
        <CampoPreco item={item} aoMudar={acoes.aoMudar} />
      </div>

      <div className="mt-1 grid grid-cols-2 gap-3">
        <select
          aria-label={`Unidade de ${item.nome}`}
          value={item.unidade ?? 'un'}
          onChange={(e) => trocarUnidade(e.target.value as UnidadeItem)}
          className={SELETOR}
        >
          {UNIDADES_ITEM.map((unidade) => (
            <option key={unidade.id} value={unidade.id}>
              {unidade.singular}
            </option>
          ))}
        </select>
        <select
          aria-label={`Categoria de ${item.nome}`}
          value={item.setor ?? 'geral'}
          onChange={(e) => {
            const setor = e.target.value as SetorMercadoId
            acoes.aoMudar(item.id, (atual) => ({ ...atual, setor }))
          }}
          className={SELETOR}
        >
          {SETORES_MERCADO.map((setor) => (
            <option key={setor.id} value={setor.id}>
              {setor.nome}
            </option>
          ))}
        </select>
      </div>

      <ReferenciasDePreco item={item} preco={preco} />

      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2">
        <p className="leading-tight">
          <span className="block text-[13px] text-mavi-apoio">Subtotal</span>
          <span data-subtotal-do-editor="" className="text-base font-bold tabular-nums text-mavi-texto">
            {preco.tipo === 'sem-preco'
              ? '—'
              : `${preco.tipo === 'estimado' ? '≈ ' : ''}${brl(preco.subtotal)}`}
          </span>
        </p>
        <div className="ml-auto flex items-center gap-2 min-[430px]:gap-3">
          <Link
            to={urlCompararItem(item.nome)}
            aria-label={`Comparar preço de ${item.nome}`}
            onClick={() => acoes.aoSairParaComparar(item.id)}
            className={`${ACAO} text-mavi-escuro`}
          >
            <IconeEtiqueta className="h-[18px] w-[18px] max-[429px]:hidden" />
            Comparar preço
          </Link>
          <button
            type="button"
            aria-label={`Remover ${item.nome}`}
            onClick={() => acoes.aoRemover(item)}
            className={`${ACAO} text-[#C62828]`}
          >
            <IconeLixeira className="h-[18px] w-[18px] max-[429px]:hidden" />
            Remover
          </button>
          <button
            type="button"
            onClick={() => acoes.aoAlternarAberto(item.id)}
            className="min-h-[44px] rounded-xl bg-mavi-escuro px-3 text-sm font-bold text-white"
          >
            Pronto
          </button>
        </div>
      </div>
    </div>
  )
}

/** Preço exibido sempre com mercado, fonte e data da coleta; a data velha aparece como é. */
function ReferenciasDePreco({ item, preco }: Pick<PropsDoEditor, 'item' | 'preco'>) {
  const temUltimaCompra = typeof item.precoAnterior === 'number'
  if (!temUltimaCompra && preco.tipo !== 'estimado') return null
  return (
    <div className="mt-2 space-y-0.5 text-[13px] leading-[18px] text-mavi-apoio">
      {temUltimaCompra && <p>Última compra: {brl(item.precoAnterior ?? 0)}</p>}
      {preco.tipo === 'estimado' && (
        <p data-fonte-da-estimativa="">
          Menor preço: {brl(preco.estimativa.unitario)} no {preco.estimativa.mercadoNome} (
          {preco.estimativa.produtoNome}). Fonte: {preco.estimativa.fonte}, coleta de{' '}
          {dia(preco.estimativa.coletadoEm)}.
        </p>
      )}
    </div>
  )
}
