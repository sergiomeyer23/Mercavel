'use client'

import { useEffect, useState } from 'react'

const PARADA_MS = 600

/** True enquanto a página rola; volta a false 600 ms depois de parar, ou na hora ao chegar no topo. */
export function useRolando(): boolean {
  const [rolando, setRolando] = useState(false)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    let ultimoY = window.scrollY

    function aoRolar() {
      const y = window.scrollY
      if (y === ultimoY) return
      ultimoY = y
      clearTimeout(timer)
      if (y <= 0) {
        setRolando(false)
        return
      }
      setRolando(true)
      timer = setTimeout(() => setRolando(false), PARADA_MS)
    }

    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => {
      clearTimeout(timer)
      window.removeEventListener('scroll', aoRolar)
    }
  }, [])

  return rolando
}
