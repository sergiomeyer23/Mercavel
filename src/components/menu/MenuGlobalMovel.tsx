'use client'

import { useRef } from 'react'
import { createPortal } from 'react-dom'
import { registrarEvento } from '../../eventos'
import { useListaAtual } from '../../gondola/lista-atual'
import { GRUPOS_DO_MENU } from '../../links-do-site'
import type { ItemDoMenu, ResumoDoMenu } from '../../links-do-site'
import { HREF_BOTAO_LISTA_TOPO } from '../../lista-unificada'
import { Link } from '../../navegacao'
import BrandLogo from '../brand/BrandLogo'
import { useJanelaModal } from '../mavi/use-janela-modal'
import { contarPendentes } from '../mavi/textos-painel'
import { IconeAvancar, IconeFechar, IconeLista } from '../portal/Icones'
import { CampoBusca } from './CampoBusca'
import { QuadroDoIcone } from './IconesDoMenu'

interface PropsMenuGlobalMovel {
  resumo: ResumoDoMenu | null
  aoFechar: () => void
  /** Fecha sem mexer no histórico: o destino escolhido já substitui a entrada do menu. */
  aoNavegar: () => void
}

/** Menu de tela cheia do celular (Figura 4). Só existe no DOM enquanto está aberto. */
export function MenuGlobalMovel({ resumo, aoFechar, aoNavegar }: PropsMenuGlobalMovel) {
  const janelaRef = useRef<HTMLDivElement>(null)
  const { pendentes } = useListaAtual()
  useJanelaModal(true, aoFechar, janelaRef)

  return createPortal(
    // acima do flutuante da Mavi (z-60); fora do cabeçalho, que é um contexto de empilhamento próprio
    <div
      ref={janelaRef}
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      tabIndex={-1}
      className="menu-global fixed inset-0 z-[70] h-[100dvh] overflow-y-auto overscroll-contain bg-white text-mavi-texto focus:outline-none"
    >
      <div className="mx-auto max-w-lg px-4 pb-[calc(12px+env(safe-area-inset-bottom))]">
        <div className="flex h-[60px] items-center justify-between">
          <Link
            to="/"
            replace
            onClick={aoNavegar}
            aria-label="Mercavel, página inicial"
            className="flex h-11 items-center"
          >
            <BrandLogo brand="mercavel" size={30} theme="light" />
          </Link>
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={aoFechar}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-mavi-borda bg-mavi-fundo"
          >
            <IconeFechar className="h-5 w-5" />
          </button>
        </div>

        <CampoBusca noMenu aoBuscar={aoNavegar} />

        <nav aria-label="Menu do site">
          {GRUPOS_DO_MENU.map((grupo) => (
            <div key={grupo.rotulo} role="group" aria-label={grupo.rotulo} className="mt-3">
              <p
                aria-hidden="true"
                className="text-xs font-bold uppercase leading-5 tracking-wider text-mavi-apoio"
              >
                {grupo.rotulo}
              </p>
              <ul className="divide-y divide-mavi-borda/70">
                {grupo.itens.map((item) => (
                  <li key={item.to}>
                    <LinhaDoMenu item={item} resumo={resumo} aoNavegar={aoNavegar} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        {pendentes.length > 0 && (
          <Link
            to={HREF_BOTAO_LISTA_TOPO}
            replace
            onClick={aoNavegar}
            className="mt-3 flex h-14 items-center gap-3 rounded-2xl border border-mavi-claro bg-mavi-suave px-3"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-mavi-escuro">
              <IconeLista className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1 leading-5">
              <span className="block text-base font-semibold">Continuar lista</span>
              <span className="block text-[13px] text-mavi-apoio">{contarPendentes(pendentes.length)}</span>
            </span>
            <IconeAvancar className="h-5 w-5 shrink-0 text-mavi-escuro" />
          </Link>
        )}
      </div>
    </div>,
    document.body,
  )
}

interface PropsLinhaDoMenu {
  item: ItemDoMenu
  resumo: ResumoDoMenu | null
  aoNavegar: () => void
}

function LinhaDoMenu({ item, resumo, aoNavegar }: PropsLinhaDoMenu) {
  const descricao = item.descricao?.(resumo)
  return (
    <Link
      to={item.to}
      replace
      onClick={() => {
        if (item.evento) registrarEvento(item.evento, { origem: 'menu' })
        aoNavegar()
      }}
      className={`flex items-center gap-3 hover:bg-mavi-fundo ${item.descricao ? 'h-[52px]' : 'h-[45px]'}`}
    >
      <QuadroDoIcone icone={item.icone} />
      <span className="min-w-0 flex-1 leading-5">
        <span className="block text-base font-semibold">{item.texto}</span>
        {descricao && <span className="block truncate text-[13px] text-mavi-apoio">{descricao}</span>}
      </span>
      <IconeAvancar className="h-4 w-4 shrink-0 text-mavi-apoio" />
    </Link>
  )
}
