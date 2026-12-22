'use client'

import { useSyncExternalStore } from 'react'

// Lista guardada só no aparelho da pessoa. O localStorage é a fonte da verdade e a memória é uma cópia
// dele; no servidor (e na hidratação) a lista é sempre vazia. Mesmo desenho da cesta (BasketContext).
export function criarListaGuardada<T>(chave: string, validar: (dados: unknown) => T[]) {
  const VAZIA: T[] = []
  const ouvintes = new Set<() => void>()
  let memoria: T[] | null = null

  function atual(): T[] {
    if (memoria === null) {
      try {
        memoria = validar(JSON.parse(localStorage.getItem(chave) ?? '[]'))
      } catch {
        memoria = VAZIA
      }
    }
    return memoria
  }

  function avisarTodos() {
    for (const avisar of ouvintes) avisar()
  }

  // outra aba mudou a lista: esquece a cópia e lê de novo
  function outraAba(e: StorageEvent) {
    if (e.key !== chave && e.key !== null) return
    memoria = null
    avisarTodos()
  }

  function assinar(avisar: () => void) {
    if (ouvintes.size === 0) window.addEventListener('storage', outraAba)
    ouvintes.add(avisar)
    return () => {
      ouvintes.delete(avisar)
      if (ouvintes.size === 0) window.removeEventListener('storage', outraAba)
    }
  }

  function mudar(funcao: (lista: T[]) => T[]) {
    memoria = validar(funcao(atual()))
    try {
      localStorage.setItem(chave, JSON.stringify(memoria))
    } catch {
      // armazenamento bloqueado: vale até fechar a página
    }
    avisarTodos()
  }

  const useLista = () => useSyncExternalStore(assinar, atual, () => VAZIA)
  return { useLista, mudar }
}

/** Só os objetos de uma lista vinda do localStorage (que pode ter qualquer coisa), sem chave repetida. */
export function objetosUnicos(dados: unknown, chave: string): Record<string, unknown>[] {
  if (!Array.isArray(dados)) return []
  const vistos = new Set<unknown>()
  return dados.filter((item) => {
    const id = item && typeof item === 'object' ? (item as Record<string, unknown>)[chave] : null
    if (typeof id !== 'string' || id === '' || vistos.has(id)) return false
    vistos.add(id)
    return true
  })
}

export const precoValido = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
