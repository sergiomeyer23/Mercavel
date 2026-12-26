'use client'

import { useEffect, useSyncExternalStore } from 'react'

const CHAVE_METRICA = 'mercavel:lista-offline:aberturas'
const MAX_ABERTURAS = 100
let aberturaContada = false
let envioEmAndamento = false

function contarAberturas(): number {
  const total = Number(localStorage.getItem(CHAVE_METRICA))
  return Number.isSafeInteger(total) && total > 0 ? Math.min(total, MAX_ABERTURAS) : 0
}

async function enviarMetrica(): Promise<void> {
  if (!navigator.onLine || envioEmAndamento) return
  envioEmAndamento = true
  const abortar = new AbortController()
  const tempo = window.setTimeout(() => abortar.abort(), 5000)
  try {
    const aberturas = contarAberturas()
    if (aberturas === 0) return
    const resposta = await fetch('/api/lista-offline', {
      method: 'POST',
      body: String(aberturas),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      keepalive: true,
      signal: abortar.signal,
    })
    if (resposta.status === 204) {
      const restante = contarAberturas() - aberturas
      if (restante > 0) localStorage.setItem(CHAVE_METRICA, String(restante))
      else localStorage.removeItem(CHAVE_METRICA)
    }
  } catch {
    // Tenta novamente ao voltar a ficar online ou na próxima abertura da lista.
  } finally {
    window.clearTimeout(tempo)
    envioEmAndamento = false
  }
}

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

export function useListaOffline(ativo: boolean): void {
  useEffect(() => {
    if (!aberturaContada && (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)
      ?.serverTiming?.some(({ name }) => name === 'mercavel-lista-offline')) {
      aberturaContada = true
      try {
        localStorage.setItem(CHAVE_METRICA, String(Math.min(contarAberturas() + 1, MAX_ABERTURAS)))
      } catch {
        // Métrica é opcional em navegadores sem armazenamento persistente.
      }
    }
    void enviarMetrica()
    window.addEventListener('online', enviarMetrica)
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) {
      return () => window.removeEventListener('online', enviarMetrica)
    }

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
      window.removeEventListener('online', enviarMetrica)
      lista?.removeEventListener('pointerdown', prepararOffline)
      lista?.removeEventListener('keydown', prepararOffline)
    }
  }, [ativo])
}
