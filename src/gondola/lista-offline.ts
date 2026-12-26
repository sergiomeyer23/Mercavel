'use client'

import { useEffect, useSyncExternalStore } from 'react'

export function estaOnline(): boolean {
  return navigator.onLine !== false
}

function assinarConexao(ouv: () => void) {
  window.addEventListener('online', ouv)
  window.addEventListener('offline', ouv)
  return () => {
    window.removeEventListener('online', ouv)
    window.removeEventListener('offline', ouv)
  }
}

export function useListaOnline(): boolean | null {
  return useSyncExternalStore(assinarConexao, estaOnline, () => null)
}

function assinarControle(ouv: () => void) {
  const serviceWorker = navigator.serviceWorker
  serviceWorker?.addEventListener('controllerchange', ouv)
  return () => serviceWorker?.removeEventListener('controllerchange', ouv)
}

function temCascaAtiva(): boolean {
  return navigator.serviceWorker?.controller?.scriptURL === new URL('/lista/sw.js', location.origin).href
}

export function useListaOffline(ativo: boolean): boolean {
  const pronta = useSyncExternalStore(assinarControle, temCascaAtiva, () => false)

  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return

    let disparado = false
    let cancelarEspera = () => {}
    function prepararOffline() {
      if (disparado || document.readyState !== 'complete' || !estaOnline() ||
        !/^\/lista\/?$/.test(window.location.pathname)) return
      disparado = true
      const serviceWorker = navigator.serviceWorker
      const operacao = ativo
        ? serviceWorker.register('/lista/sw.js', { scope: '/lista', updateViaCache: 'none' })
        : serviceWorker.getRegistration('/lista').then((registro) =>
          registro?.scope === new URL('/lista', location.origin).href ? registro.update() : undefined)
      void operacao.catch(() => { disparado = false })
    }
    function agendar() {
      cancelarEspera()
      if (typeof window.requestIdleCallback === 'function') {
        const id = window.requestIdleCallback(prepararOffline, { timeout: 2000 })
        cancelarEspera = () => window.cancelIdleCallback(id)
      } else {
        const id = window.setTimeout(prepararOffline, 500)
        cancelarEspera = () => window.clearTimeout(id)
      }
    }

    if (document.readyState === 'complete') agendar()
    window.addEventListener('load', agendar)
    window.addEventListener('online', agendar)
    const lista = document.querySelector('[data-lista-hub]')
    lista?.addEventListener('pointerdown', prepararOffline)
    lista?.addEventListener('keydown', prepararOffline)
    return () => {
      cancelarEspera()
      window.removeEventListener('load', agendar)
      window.removeEventListener('online', agendar)
      lista?.removeEventListener('pointerdown', prepararOffline)
      lista?.removeEventListener('keydown', prepararOffline)
    }
  }, [ativo])

  return ativo && pronta
}
