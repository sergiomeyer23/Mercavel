'use client'

import { useListaAtual } from '../../gondola/lista-atual'
import { HREF_BOTAO_LISTA_TOPO } from '../../lista-unificada'
import { Link } from '../../navegacao'
import { textoContinuarLista } from '../mavi/textos-painel'
import { IconeLista, IconeSeta } from './Icones'

// Fica abaixo da busca para aparecer ou sumir sem empurrar o campo. Mostra só a contagem,
// nunca o nome dos itens.
export default function ContinuarListaHome() {
  const { pendentes } = useListaAtual()
  if (pendentes.length === 0) return null

  return (
    <Link
      to={HREF_BOTAO_LISTA_TOPO}
      className="mt-4 inline-flex h-[52px] max-w-full items-center gap-3 rounded-2xl border border-mavi-primario bg-mavi-suave px-4 text-base font-semibold text-mavi-escuro hover:bg-mavi-claro"
    >
      <IconeLista className="h-5 w-5 shrink-0" />
      <span>{textoContinuarLista(pendentes.length)}</span>
      <IconeSeta className="h-5 w-5 shrink-0" />
    </Link>
  )
}
