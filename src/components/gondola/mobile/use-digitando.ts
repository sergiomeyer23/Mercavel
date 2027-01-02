'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { FocusEvent } from 'react'

const ESPERA_DO_TOQUE_MS = 250

export interface EstadoDoTeclado {
  /** Campo de texto em foco num aparelho de toque: o teclado está (ou vai ficar) aberto. */
  digitando: boolean
  aoFocar: (e: FocusEvent<HTMLElement>) => void
  aoDesfocar: () => void
}

/**
 * O foco sai do campo no começo do toque. Se o rodapé voltasse ali mesmo, apareceria debaixo do dedo
 * e engoliria o clique em "Pronto" ou na linha: ele espera o toque terminar.
 */
export function useDigitando(): EstadoDoTeclado {
  const [digitando, setDigitando] = useState(false)
  const esperaRef = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(esperaRef.current), [])

  const aoDesfocar = useCallback(() => {
    window.clearTimeout(esperaRef.current)
    esperaRef.current = window.setTimeout(() => setDigitando(false), ESPERA_DO_TOQUE_MS)
  }, [])

  const aoFocar = useCallback(
    (e: FocusEvent<HTMLElement>) => {
      if (!(e.target instanceof HTMLInputElement) || !window.matchMedia('(pointer: coarse)').matches) {
        aoDesfocar()
        return
      }
      window.clearTimeout(esperaRef.current)
      setDigitando(true)
    },
    [aoDesfocar],
  )

  return { digitando, aoFocar, aoDesfocar }
}
