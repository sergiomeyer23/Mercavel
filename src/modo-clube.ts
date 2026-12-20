import { useSyncExternalStore } from 'react'
import type { ModoClube } from './calculos'

// ter ou não ter o clube é da pessoa, não da busca: a escolha vale no site todo e fica guardada no aparelho
const CHAVE = 'mercavel-modo-clube'
const ouvintes = new Set<() => void>()
let atual: ModoClube | null = null

function ler(): ModoClube {
  if (atual) return atual
  try {
    const guardado = localStorage.getItem(CHAVE)
    atual = guardado === 'so-clube' || guardado === 'sem-clube' ? guardado : 'todos'
  } catch {
    atual = 'todos'
  }
  return atual
}

function mudar(modo: ModoClube) {
  atual = modo
  try {
    localStorage.setItem(CHAVE, modo)
  } catch {
    // armazenamento bloqueado: vale até fechar a página
  }
  for (const avisar of ouvintes) avisar()
}

function ouvir(avisar: () => void) {
  ouvintes.add(avisar)
  return () => ouvintes.delete(avisar)
}

// no servidor (e na hidratação) é sempre "todos"
export function useModoClube() {
  const modo = useSyncExternalStore(ouvir, ler, () => 'todos' as const)
  return [modo, mudar] as const
}

const formatoDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' })
const semAviso = () => () => {}

// dia de hoje em Cascavel (AAAA-MM-DD). no servidor é null: a página pronta pode ter sido gerada ontem
export function useHoje() {
  return useSyncExternalStore(
    semAviso,
    () => formatoDia.format(new Date()),
    () => null,
  )
}
