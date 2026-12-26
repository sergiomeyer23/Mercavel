'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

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

export function useListaOffline(ativo: boolean): boolean {
  const [mostrarProntidao, setMostrarProntidao] = useState(false)

  useEffect(() => {
    if (!ativo || !('serviceWorker' in navigator)) return

    const registro = navigator.serviceWorker
    const workerLista = new URL('/lista/sw.js', location.origin).href
    let pronta = false
    let esconder: number | undefined
    let resposta: MessagePort | undefined

    function atualizarProntidao(presente: boolean) {
      if (pronta === presente) return
      pronta = presente
      clearTimeout(esconder)
      setMostrarProntidao(pronta)
      if (pronta) esconder = window.setTimeout(() => setMostrarProntidao(false), 8000)
    }

    function conferir() {
      if (document.visibilityState === 'hidden') return
      resposta?.close()
      const worker = registro.controller
      if (worker?.scriptURL !== workerLista || worker.state !== 'activated') {
        atualizarProntidao(false)
        return
      }

      const canal = new MessageChannel()
      resposta = canal.port1
      resposta.onmessage = (evento) => {
        canal.port1.close()
        if (registro.controller === worker) atualizarProntidao(evento.data === true)
      }
      worker.postMessage({ tipo: 'conferir-casca-lista', online: estaOnline() }, [canal.port2])
    }

    conferir()
    const intervalo = window.setInterval(conferir, 2500)
    registro.addEventListener('controllerchange', conferir)
    document.addEventListener('visibilitychange', conferir)
    window.addEventListener('online', conferir)
    window.addEventListener('offline', conferir)
    return () => {
      resposta?.close()
      clearTimeout(esconder)
      clearInterval(intervalo)
      registro.removeEventListener('controllerchange', conferir)
      document.removeEventListener('visibilitychange', conferir)
      window.removeEventListener('online', conferir)
      window.removeEventListener('offline', conferir)
    }
  }, [ativo])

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

  return ativo && mostrarProntidao
}
