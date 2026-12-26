'use client'

import { useMemo, useSyncExternalStore } from 'react'
import { escolherListaParaContinuar } from '../../gondola/backup'
import {
  assinarEstadoGondola,
  obterEstadoCliente,
  obterEstadoServidor,
  selecionarListaNoStore,
} from '../../gondola/store'
import { Link } from '../../navegacao'
import { IconeLista } from './Icones'

// Espaço reservado de altura fixa (44px) abaixo da busca na home:
// - Sem lista ou sem pendentes: exibe o atalho genérico para montar a lista (sem bloco vazio).
// - Com lista pendente: troca no mesmo espaço para "Continuar lista: N pendentes",
//   sem expor nomes de itens e sem empurrar a busca em 360px.
export default function ContinuarListaHome() {
  const { listas, listaAtivaId } = useSyncExternalStore(
    assinarEstadoGondola,
    obterEstadoCliente,
    obterEstadoServidor,
  )

  const alvo = useMemo(
    () => escolherListaParaContinuar(listas, listaAtivaId),
    [listas, listaAtivaId],
  )

  if (!alvo) {
    return (
      <div className="mt-4 flex h-11 items-center">
        <Link
          to="/lista"
          className="inline-flex h-11 max-w-full items-center gap-2 truncate rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-tinta-900 transition hover:border-marca-500 hover:bg-marca-50"
        >
          <IconeLista className="h-4 w-4 shrink-0 text-marca-700" />
          <span className="truncate">Montar minha lista no mercado</span>
        </Link>
      </div>
    )
  }

  const texto = `Continuar lista: ${alvo.pendentes} ${alvo.pendentes === 1 ? 'pendente' : 'pendentes'}`

  return (
    <div className="mt-4 flex h-11 items-center">
      <Link
        to="/lista"
        onClick={() => selecionarListaNoStore(alvo.listaId)}
        className="inline-flex h-11 max-w-full items-center gap-2 truncate rounded-xl border border-marca-500 bg-marca-50 px-3.5 text-sm font-bold text-marca-900 shadow-sm transition hover:bg-marca-100"
      >
        <IconeLista className="h-4 w-4 shrink-0 text-marca-700" />
        <span className="truncate">{texto}</span>
        <span aria-hidden="true" className="shrink-0">
          →
        </span>
      </Link>
    </div>
  )
}
