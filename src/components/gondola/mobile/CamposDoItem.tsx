'use client'

import { useId, useState } from 'react'
import { formatarCampoPreco } from '../../../gondola/calculos'
import {
  aceitaDecimal,
  alternarModoPreco,
  lerPrecoDigitado,
  lerQuantidade,
  precoNoModo,
  proximaQuantidade,
} from '../../../gondola/lista-mobile-regras'
import { formatarQuantidadeUnidade, UNIDADES_ITEM } from '../../../gondola/setores'
import type { ItemListaGenerica, ModoPrecoItem } from '../../../gondola/tipos'
import { IconeMais, IconeMenos } from '../../portal/Icones'
import { IconeAlternar } from './IconesDaLista'
import type { MudarItem } from './LinhaDoItem'

interface PropsDoCampo {
  item: ItemListaGenerica
  aoMudar: MudarItem
}

const ROTULO = 'block pb-1 text-[13px] font-medium leading-4 text-mavi-texto'
const CAIXA =
  'h-[52px] rounded-xl border bg-white has-[input:focus]:border-mavi-escuro has-[input:focus]:ring-2 has-[input:focus]:ring-mavi-primario/50'
const BOTAO_PASSO = 'flex h-[50px] w-11 shrink-0 items-center justify-center disabled:opacity-40'
const BOLINHA = 'flex h-7 w-7 items-center justify-center rounded-full border'

/** O campo mostra "2 un": mexer só no número, sem apagar a unidade, também vale. */
function semUnidade(texto: string): string {
  return texto.replace(/\s*[a-zç]+\s*$/i, '')
}

export function CampoQuantidade({ item, aoMudar }: PropsDoCampo) {
  const id = useId()
  const [rascunho, setRascunho] = useState<string | null>(null)
  const menor = proximaQuantidade(item.quantidade, -1)

  function andar(direcao: 1 | -1) {
    setRascunho(null)
    aoMudar(item.id, (atual) => ({ ...atual, quantidade: proximaQuantidade(atual.quantidade, direcao) }))
  }

  function digitar(texto: string) {
    setRascunho(texto)
    const quantidade = lerQuantidade(semUnidade(texto), item.unidade)
    if (quantidade !== null) aoMudar(item.id, (atual) => ({ ...atual, quantidade }))
  }

  return (
    <div className="min-w-0">
      <label htmlFor={id} className={ROTULO}>
        Quantidade
      </label>
      <div className={`flex items-center border-mavi-borda ${CAIXA}`}>
        <button
          type="button"
          aria-label={`Diminuir quantidade de ${item.nome}`}
          disabled={menor >= item.quantidade}
          onClick={() => andar(-1)}
          className={BOTAO_PASSO}
        >
          <span className={`${BOLINHA} border-[#9AA8A0] text-mavi-texto`}>
            <IconeMenos className="h-4 w-4" />
          </span>
        </button>
        <input
          id={id}
          type="text"
          inputMode={aceitaDecimal(item.unidade) ? 'decimal' : 'numeric'}
          autoComplete="off"
          enterKeyHint="done"
          value={rascunho ?? formatarQuantidadeUnidade(item.quantidade, item.unidade)}
          aria-invalid={rascunho !== null && lerQuantidade(semUnidade(rascunho), item.unidade) === null}
          onFocus={(e) => e.currentTarget.select()}
          onClick={(e) => rascunho === null && e.currentTarget.select()}
          onChange={(e) => digitar(e.target.value)}
          onBlur={() => setRascunho(null)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="h-full w-full min-w-0 bg-transparent text-center text-base font-semibold text-mavi-texto outline-none focus-visible:outline-none aria-[invalid=true]:text-[#C62828]"
        />
        <button
          type="button"
          aria-label={`Aumentar quantidade de ${item.nome}`}
          onClick={() => andar(1)}
          className={BOTAO_PASSO}
        >
          <span className={`${BOLINHA} border-mavi-primario bg-mavi-claro text-mavi-escuro`}>
            <IconeMais className="h-4 w-4" />
          </span>
        </button>
      </div>
    </div>
  )
}

function rotuloDoModo(item: ItemListaGenerica, modo: ModoPrecoItem): string {
  if (modo === 'total') return 'total do item'
  return `por ${UNIDADES_ITEM.find((unidade) => unidade.id === item.unidade)?.sigla ?? 'un'}`
}

export function CampoPreco({ item, aoMudar }: PropsDoCampo) {
  const id = useId()
  const [rascunho, setRascunho] = useState<string | null>(null)
  const [modo, setModo] = useState<ModoPrecoItem>(item.modoPreco)
  const valor = precoNoModo(item, modo)
  const invalido = rascunho !== null && lerPrecoDigitado(rascunho).tipo === 'invalido'
  const outroModo: ModoPrecoItem = modo === 'unitario' ? 'total' : 'unitario'

  function digitar(texto: string) {
    const corpo = texto.replace(/R\$\s?/gi, '')
    setRascunho(corpo ? `R$ ${corpo}` : '')
    const lido = lerPrecoDigitado(corpo)
    // Inválido fica só no campo: o preço salvo continua o último válido.
    if (lido.tipo === 'invalido') return
    const precoGondola = lido.tipo === 'valido' ? lido.valor : null
    aoMudar(item.id, (atual) => ({ ...atual, precoGondola, modoPreco: modo }))
  }

  function alternar() {
    setRascunho(null)
    setModo(outroModo)
    aoMudar(item.id, (atual) => alternarModoPreco(atual, outroModo))
  }

  return (
    <div className="min-w-0">
      <label htmlFor={id} className={ROTULO}>
        Preço da gôndola
      </label>
      <div className={`${CAIXA} ${invalido ? 'border-[#C62828]' : 'border-mavi-borda'}`}>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          aria-label={`Preço da gôndola de ${item.nome}`}
          aria-invalid={invalido}
          placeholder="R$ 0,00"
          value={rascunho ?? (valor === null ? '' : `R$ ${formatarCampoPreco(valor)}`)}
          onFocus={(e) => e.currentTarget.select()}
          // No toque, o clique que vem depois do foco desfaz a seleção.
          onClick={(e) => rascunho === null && e.currentTarget.select()}
          onChange={(e) => digitar(e.target.value)}
          onBlur={() => setRascunho(null)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          className="h-full w-full min-w-0 rounded-xl bg-transparent px-3 text-base font-semibold text-mavi-texto outline-none focus-visible:outline-none placeholder:font-normal placeholder:text-mavi-apoio"
        />
      </div>
      <button
        type="button"
        aria-label={`Preço ${rotuloDoModo(item, modo)}. Trocar para ${rotuloDoModo(item, outroModo)}`}
        onClick={alternar}
        className="flex min-h-[44px] items-center gap-1 px-1 text-[13px] text-mavi-apoio"
      >
        {rotuloDoModo(item, modo)}
        <IconeAlternar className="h-4 w-4 text-mavi-escuro" />
      </button>
    </div>
  )
}
