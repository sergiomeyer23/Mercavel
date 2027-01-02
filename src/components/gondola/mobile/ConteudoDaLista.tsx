'use client'

import { useMemo } from 'react'
import type { PrecoDaLinha } from '../../../gondola/lista-mobile-regras'
import { agruparItensPorSetor } from '../../../gondola/setores'
import type { ItemListaGenerica } from '../../../gondola/tipos'
import { IconeFechar } from '../../portal/Icones'
import { LinhaDoItem } from './LinhaDoItem'
import type { AcoesDaLinha } from './LinhaDoItem'

interface PropsDoConteudo {
  itens: readonly ItemListaGenerica[]
  /** Da lista inteira: com o filtro ligado, "nada à vista" não é "lista vazia". */
  totalDaLista: number
  offline: boolean
  apenasPendentes: boolean
  ordemDeAdicao: boolean
  itemAbertoId: string | null
  destacadoId: string | null
  precoDe: (item: ItemListaGenerica) => PrecoDaLinha
  acoes: AcoesDaLinha
  aoDesligarFiltro: () => void
}

export function ConteudoDaLista(props: PropsDoConteudo) {
  const { itens, totalDaLista, offline, apenasPendentes, ordemDeAdicao, aoDesligarFiltro } = props
  const grupos = useMemo(() => (ordemDeAdicao ? [] : agruparItensPorSetor(itens)), [itens, ordemDeAdicao])

  function desenharItens(daVez: readonly ItemListaGenerica[], rotulo: { nome: string } | { id: string }) {
    return (
      <ul
        aria-label={'nome' in rotulo ? rotulo.nome : undefined}
        aria-labelledby={'id' in rotulo ? rotulo.id : undefined}
      >
        {daVez.map((item) => (
          <LinhaDoItem
            key={item.id}
            item={item}
            preco={props.precoDe(item)}
            aberto={props.itemAbertoId === item.id}
            destacado={props.destacadoId === item.id}
            acoes={props.acoes}
          />
        ))}
      </ul>
    )
  }

  return (
    <div className="px-4">
      {offline && (
        <p role="status" className="mb-1.5 rounded-xl bg-[#FFF4DB] px-3 py-2 text-sm text-[#6B4A00]">
          Sem internet. A lista continua funcionando neste aparelho.
        </p>
      )}
      {apenasPendentes && (
        <button
          type="button"
          aria-label="Desligar o filtro Só pendentes"
          onClick={aoDesligarFiltro}
          className="flex min-h-[44px] items-center"
        >
          <span className="flex h-8 items-center gap-1.5 rounded-full bg-mavi-claro px-3 text-sm font-semibold text-mavi-escuro">
            Só pendentes
            <IconeFechar className="h-4 w-4" />
          </span>
        </button>
      )}
      {totalDaLista === 0 && (
        <div className="px-4 pt-16 text-center">
          <p className="text-xl font-bold text-mavi-texto">Sua lista está vazia</p>
          <p className="mt-1.5 text-base text-mavi-apoio">
            Adicione um item acima ou peça para a Mavi montar
          </p>
        </div>
      )}
      {totalDaLista > 0 && itens.length === 0 && (
        <p className="pt-12 text-center text-base text-mavi-apoio">Nenhum item pendente nesta lista.</p>
      )}
      {ordemDeAdicao && itens.length > 0 && desenharItens(itens, { nome: 'Itens na ordem de adição' })}
      {grupos.map((grupo) => {
        const idDoRotulo = `categoria-${grupo.setor}`
        return (
          <div key={grupo.setor} className="pt-0.5 first:pt-0">
            <h2
              id={idDoRotulo}
              className="inline-flex h-5 items-center rounded-l-[3px] rounded-r-lg border-l-4 border-mavi-primario bg-[#EAF1F5] px-2 align-top text-xs font-bold uppercase leading-5 tracking-wide text-mavi-texto tela-baixa:flex tela-baixa:h-4 tela-baixa:w-fit"
            >
              {grupo.nome}
            </h2>
            {desenharItens(grupo.itens, { id: idDoRotulo })}
          </div>
        )
      })}
    </div>
  )
}
