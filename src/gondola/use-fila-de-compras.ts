'use client'

import { useEffect } from 'react'
import { sincronizarFilaPendente } from './sincronizacao'
import { recarregarEstadoDoStorage } from './store'

/** Tenta enviar as compras pendentes na abertura e sempre que a internet voltar. */
export function useFilaDeCompras(): void {
  useEffect(() => {
    const tentarSync = () => {
      void sincronizarFilaPendente().then(() => {
        recarregarEstadoDoStorage()
      })
    }
    tentarSync()
    window.addEventListener('online', tentarSync)
    return () => window.removeEventListener('online', tentarSync)
  }, [])
}
