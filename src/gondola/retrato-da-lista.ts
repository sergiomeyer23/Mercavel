// Onde a pessoa estava quando saiu para comparar: voltar devolve lista, item aberto e rolagem.

const CHAVE_RETRATO = 'mercavel:lista-retrato:v1'
/** Depois disso, abrir /lista é uma visita nova, não uma volta. */
const VALIDADE_MS = 30 * 60 * 1000

export interface RetratoDaLista {
  listaId: string
  itemAbertoId: string | null
  rolagemY: number
}

export function guardarRetratoDaLista(retrato: RetratoDaLista): void {
  try {
    sessionStorage.setItem(CHAVE_RETRATO, JSON.stringify({ ...retrato, em: Date.now() }))
  } catch {
    // sem armazenamento de sessão, voltar abre a lista no topo
  }
}

export function lerRetratoDaLista(listaId: string): RetratoDaLista | null {
  try {
    const lido = JSON.parse(sessionStorage.getItem(CHAVE_RETRATO) ?? 'null') as
      (Partial<RetratoDaLista> & { em?: number }) | null
    if (!lido || lido.listaId !== listaId || typeof lido.rolagemY !== 'number') return null
    if (typeof lido.em !== 'number' || Date.now() - lido.em > VALIDADE_MS) return null
    const itemAbertoId = typeof lido.itemAbertoId === 'string' ? lido.itemAbertoId : null
    return { listaId, itemAbertoId, rolagemY: lido.rolagemY }
  } catch {
    return null
  }
}

export function esquecerRetratoDaLista(): void {
  try {
    sessionStorage.removeItem(CHAVE_RETRATO)
  } catch {
    // nada guardado, nada a esquecer
  }
}
