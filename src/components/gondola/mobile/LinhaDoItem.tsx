'use client'

import { memo, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { separarEspecificacao } from '../../../gondola/lista-mobile-regras'
import type { PrecoDaLinha } from '../../../gondola/lista-mobile-regras'
import { formatarQuantidadeUnidade } from '../../../gondola/setores'
import { LIMITES_COMPRA } from '../../../gondola/tipos'
import type { ItemListaGenerica } from '../../../gondola/tipos'
import { brl } from '../../../utils'
import { IconeCheck } from '../../portal/Icones'
import { EditorDoItem } from './EditorDoItem'

export type MudarItem = (id: string, mudar: (item: ItemListaGenerica) => ItemListaGenerica) => void

export interface AcoesDaLinha {
  aoMarcar: (item: ItemListaGenerica) => void
  aoAlternarAberto: (id: string) => void
  aoMudar: MudarItem
  aoRemover: (item: ItemListaGenerica) => void
  aoSairParaComparar: (itemId: string) => void
}

interface PropsDaLinha {
  item: ItemListaGenerica
  preco: PrecoDaLinha
  aberto: boolean
  destacado: boolean
  acoes: AcoesDaLinha
}

/** O botão da linha é o mesmo aberto ou fechado: fechar devolve o foco a ele sem procurar. */
export function idDoBotaoDaLinha(itemId: string): string {
  return `linha-da-lista-${itemId}`
}

export const LinhaDoItem = memo(function LinhaDoItem({
  item,
  preco,
  aberto,
  destacado,
  acoes,
}: PropsDaLinha) {
  const idBotao = idDoBotaoDaLinha(item.id)
  const { principal, especificacao } = separarEspecificacao(item.nome)
  const apagado = item.pego ? 'text-mavi-apoio' : ''

  return (
    <li
      data-item-da-lista={item.id}
      className={
        aberto
          ? '-mx-2 my-1 rounded-2xl border border-mavi-primario bg-mavi-suave p-3'
          : `shadow-[inset_0_-1px_0_#E6EDE8] transition-colors duration-500 motion-reduce:transition-none ${destacado ? 'bg-mavi-claro' : ''}`
      }
    >
      <div className={`flex items-center ${aberto ? '-ml-[14px] -mr-[5px]' : '-ml-[9px]'}`}>
        <button
          type="button"
          role="checkbox"
          aria-checked={item.pego}
          aria-label={item.pego ? `Desmarcar ${item.nome}` : `Marcar ${item.nome} como pego`}
          onClick={() => acoes.aoMarcar(item)}
          className={`flex w-11 shrink-0 items-center justify-center rounded-full ${ALTURA_DA_LINHA}`}
        >
          <span
            className={`flex h-[26px] w-[26px] items-center justify-center rounded-full border-[1.5px] transition-colors duration-[180ms] motion-reduce:transition-none ${
              item.pego ? 'border-mavi-primario bg-mavi-primario text-white' : 'border-[#9AA8A0] bg-white'
            }`}
          >
            {item.pego && <IconeCheck className="h-4 w-4" />}
          </span>
        </button>

        {aberto && <NomeEditavel key="nome" item={item} aoMudar={acoes.aoMudar} />}

        <button
          key="linha"
          id={idBotao}
          type="button"
          aria-expanded={aberto}
          aria-label={`Abrir edição de ${item.nome}`}
          aria-describedby={`${idBotao}-resumo`}
          onClick={() => acoes.aoAlternarAberto(item.id)}
          className={`flex items-center gap-2 pl-0.5 text-left ${ALTURA_DA_LINHA} ${aberto ? 'shrink-0' : 'min-w-0 flex-1'}`}
        >
          {!aberto && (
            <span className="flex min-w-0 flex-1 items-baseline gap-2 text-base leading-5">
              <span
                className={`line-clamp-2 min-w-0 break-words font-semibold ${item.pego ? 'line-through' : 'text-mavi-texto'} ${apagado}`}
                data-nome-do-item=""
              >
                {principal}
                {especificacao && <span className="font-normal text-mavi-apoio"> {especificacao}</span>}
              </span>
              <span className={`shrink-0 whitespace-nowrap text-sm text-mavi-apoio ${apagado}`}>
                {formatarQuantidadeUnidade(item.quantidade, item.unidade)}
              </span>
            </span>
          )}
          <SubtotalDaLinha preco={preco} pego={item.pego} />
        </button>
        <span id={`${idBotao}-resumo`} className="sr-only">
          {formatarQuantidadeUnidade(item.quantidade, item.unidade)}, {descreverPreco(preco)}
        </span>
      </div>
      {aberto && <EditorDoItem item={item} preco={preco} acoes={acoes} />}
    </li>
  )
})

const ALTURA_DA_LINHA = 'min-h-[44px]'

function descreverPreco(preco: PrecoDaLinha): string {
  if (preco.tipo === 'sem-preco') return 'sem preço'
  return `${preco.tipo === 'estimado' ? 'estimado em' : 'subtotal'} ${brl(preco.subtotal)}`
}

/** Estimado leva ≈ e tom secundário; o preço que a pessoa digitou fica na cor principal. */
export function SubtotalDaLinha({ preco, pego }: { preco: PrecoDaLinha; pego: boolean }) {
  const cor = preco.tipo === 'informado' && !pego ? 'text-mavi-texto' : 'text-mavi-apoio'
  return (
    <span data-subtotal="" className={`shrink-0 whitespace-nowrap text-base font-bold tabular-nums ${cor}`}>
      {preco.tipo === 'sem-preco' ? '—' : `${preco.tipo === 'estimado' ? '≈ ' : ''}${brl(preco.subtotal)}`}
    </span>
  )
}

function NomeEditavel({ item, aoMudar }: { item: ItemListaGenerica; aoMudar: MudarItem }) {
  const [rascunho, setRascunho] = useState<string | null>(null)
  // Enter e Esc devolvem o foco ao nome; sair tocando em outro campo não pode roubá-lo de volta.
  const [devolverFoco, setDevolverFoco] = useState(false)

  function confirmar() {
    const nome = rascunho?.trim().slice(0, LIMITES_COMPRA.maxNomeItem)
    setRascunho(null)
    // Nome vazio não apaga o item: volta o que estava.
    if (nome && nome !== item.nome) aoMudar(item.id, (atual) => ({ ...atual, nome, produtoId: undefined }))
  }

  function tecla(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter' && e.key !== 'Escape') return
    setDevolverFoco(true)
    if (e.key === 'Enter') {
      confirmar()
      return
    }
    // Esc aqui desiste só do nome; o item continua aberto.
    e.stopPropagation()
    setRascunho(null)
  }

  if (rascunho === null) {
    return (
      <button
        type="button"
        autoFocus={devolverFoco}
        aria-label={`Editar nome de ${item.nome}`}
        onClick={() => {
          setDevolverFoco(false)
          setRascunho(item.nome)
        }}
        className={`min-w-0 flex-1 break-words pl-0.5 pr-2 text-left text-base font-semibold leading-5 text-mavi-texto ${ALTURA_DA_LINHA}`}
      >
        {item.nome}
      </button>
    )
  }
  return (
    <input
      type="text"
      autoFocus
      aria-label={`Nome de ${item.nome}`}
      value={rascunho}
      maxLength={LIMITES_COMPRA.maxNomeItem}
      enterKeyHint="done"
      onChange={(e) => setRascunho(e.target.value)}
      onKeyDown={tecla}
      onBlur={confirmar}
      className="mr-2 h-11 min-w-0 flex-1 rounded-xl border border-mavi-escuro bg-white px-2 text-base font-semibold text-mavi-texto"
    />
  )
}
