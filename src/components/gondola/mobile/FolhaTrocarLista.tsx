'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'
import { itensPendentes } from '../../../gondola/lista-atual'
import { ATALHOS_NOVAS_LISTAS } from '../../../gondola/setores'
import { LIMITES_COMPRA } from '../../../gondola/tipos'
import { IconeCheck } from '../../portal/Icones'
import { Folha, LINHA_DA_FOLHA } from './Folha'
import type { PropsDasFolhas } from './FolhasDaLista'

type Props = Pick<PropsDasFolhas, 'listas' | 'lista' | 'aoFechar' | 'aoSelecionarLista' | 'aoCriarLista'>

export function FolhaTrocarLista({ listas, lista, aoFechar, aoSelecionarLista, aoCriarLista }: Props) {
  const [nome, setNome] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const atalhos = ATALHOS_NOVAS_LISTAS.filter((atalho) => !listas.some((l) => l.nome === atalho))

  function criar(nomeNovo: string) {
    if (!nomeNovo.trim()) {
      setErro('Dê um nome para a nova lista.')
      return
    }
    if (!aoCriarLista(nomeNovo)) {
      setErro(`Você já tem ${LIMITES_COMPRA.maxListas} listas. Exclua uma antes de criar outra.`)
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    criar(nome)
  }

  return (
    <Folha titulo="Trocar de lista" aoFechar={aoFechar}>
      <ul>
        {listas.map((opcao) => {
          const atual = opcao.id === lista.id
          const pendentes = itensPendentes(opcao.itens).length
          return (
            <li key={opcao.id}>
              <button
                type="button"
                aria-current={atual ? 'true' : undefined}
                onClick={() => aoSelecionarLista(opcao.id)}
                className={`${LINHA_DA_FOLHA} text-mavi-texto`}
              >
                <span className={`min-w-0 flex-1 break-words ${atual ? 'font-bold' : ''}`}>{opcao.nome}</span>
                <span className="shrink-0 text-sm font-normal text-mavi-apoio">
                  {pendentes} {pendentes === 1 ? 'pendente' : 'pendentes'}
                </span>
                <span className="flex w-6 shrink-0 justify-end text-mavi-escuro">
                  {atual && <IconeCheck className="h-5 w-5" />}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <form onSubmit={enviar} className="pt-4">
        <label htmlFor="nome-da-nova-lista" className="block pb-1.5 text-sm font-semibold text-mavi-texto">
          Nova lista
        </label>
        <div className="flex gap-2">
          <input
            id="nome-da-nova-lista"
            type="text"
            value={nome}
            maxLength={LIMITES_COMPRA.maxNomeLista}
            autoComplete="off"
            enterKeyHint="done"
            placeholder="Nome da lista"
            onChange={(e) => {
              setNome(e.target.value)
              setErro(null)
            }}
            className="h-12 min-w-0 flex-1 rounded-xl border border-mavi-borda bg-white px-3 text-base text-mavi-texto placeholder:text-mavi-apoio"
          />
          <button
            type="submit"
            className="min-h-[48px] shrink-0 rounded-xl bg-mavi-escuro px-4 text-base font-bold text-white"
          >
            Criar
          </button>
        </div>
        {erro && (
          <p role="alert" className="pt-1.5 text-sm font-medium text-[#C62828]">
            {erro}
          </p>
        )}
      </form>

      {atalhos.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-3">
          {atalhos.map((atalho) => (
            <button
              key={atalho}
              type="button"
              onClick={() => criar(atalho)}
              className="min-h-[44px] rounded-full border border-mavi-borda px-4 text-sm font-semibold text-mavi-texto"
            >
              + {atalho}
            </button>
          ))}
        </div>
      )}
    </Folha>
  )
}
