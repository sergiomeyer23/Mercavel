'use client'

import { useHoje } from '../modo-clube'
import { patrocinioDoLugar } from '../patrocinio'
import type { LugarDoPatrocinio } from '../patrocinio'

// Fica fora das listas de preço, com o rótulo sempre à vista. Sem patrocínio ligado, não ocupa espaço nenhum.
export default function EspacoPatrocinado({ lugar }: { lugar: LugarDoPatrocinio }) {
  const anuncio = patrocinioDoLugar(lugar, useHoje())
  if (!anuncio) return null
  return (
    <aside aria-label="Anúncio" className="rounded-xl border border-gray-300 bg-white p-4">
      <p className="text-xs font-semibold text-gray-500">Anúncio. Não muda a ordem dos preços.</p>
      <a href={anuncio.link} target="_blank" rel="sponsored noopener noreferrer" className="mt-1 block text-sm text-gray-800 hover:underline">
        <strong>{anuncio.empresa}</strong> {anuncio.texto}
      </a>
    </aside>
  )
}
