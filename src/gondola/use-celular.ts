'use client'

import { useSyncExternalStore } from 'react'

/** Mesmo corte do `md` do Tailwind: abaixo de 768px vale a tela de celular. */
const CONSULTA_CELULAR = '(max-width: 767.98px)'

function assinarLargura(avisar: () => void): () => void {
  const consulta = window.matchMedia(CONSULTA_CELULAR)
  consulta.addEventListener('change', avisar)
  return () => consulta.removeEventListener('change', avisar)
}

export function useCelular(): boolean {
  return useSyncExternalStore(
    assinarLargura,
    () => window.matchMedia(CONSULTA_CELULAR).matches,
    () => false,
  )
}
