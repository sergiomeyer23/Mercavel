'use client'

import { useListaAtual } from '../../gondola/lista-atual'
import { HREF_BOTAO_LISTA_TOPO } from '../../lista-unificada'
import { Link } from '../../navegacao'
import { contarItensPendentes, contarPendentes, textoContinuarLista } from '../mavi/textos-painel'
import { IconeLista, IconeSeta } from './Icones'

// Fica abaixo da busca para aparecer ou sumir sem empurrar o campo. Mostra só a contagem,
// nunca o nome dos itens. No celular é uma linha discreta; do tablet para cima segue o botão antigo.
export default function ContinuarListaHome() {
  const { pendentes } = useListaAtual()
  const n = pendentes.length
  if (n === 0) return null

  return (
    <Link
      to={HREF_BOTAO_LISTA_TOPO}
      className="mt-3 flex h-14 items-center gap-3 rounded-2xl border border-mavi-borda bg-white px-3 text-base font-semibold text-mavi-texto hover:bg-mavi-fundo md:mt-4 md:inline-flex md:h-[52px] md:max-w-full md:border-mavi-primario md:bg-mavi-suave md:px-4 md:text-mavi-escuro md:hover:bg-mavi-claro"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-mavi-claro text-mavi-escuro md:contents">
        <IconeLista className="h-5 w-5 shrink-0" />
      </span>
      <span className="max-md:hidden">{textoContinuarLista(n)}</span>
      <span aria-hidden="true" className="min-w-0 flex-1 truncate md:hidden">
        Continuar lista{' '}
        <span className="text-[15px] font-normal text-mavi-apoio">· {contarPendentes(n)}</span>
      </span>
      <span className="sr-only md:hidden">Continuar lista com {contarItensPendentes(n)}</span>
      <IconeSeta className="h-5 w-5 shrink-0 max-md:text-mavi-escuro" />
    </Link>
  )
}
