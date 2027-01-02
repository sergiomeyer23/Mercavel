// O card da home avisa se está na tela; o flutuante, que mora no layout raiz, recolhe enquanto
// estiver. Store em vez de seletor no DOM: o card monta e desmonta com a navegação.
let visivel = false
const ouvintes = new Set<() => void>()

export function definirCardHomeVisivel(novo: boolean): void {
  if (novo === visivel) return
  visivel = novo
  ouvintes.forEach((avisar) => avisar())
}

export function assinarCardHomeVisivel(avisar: () => void): () => void {
  ouvintes.add(avisar)
  return () => {
    ouvintes.delete(avisar)
  }
}

export function lerCardHomeVisivel(): boolean {
  return visivel
}
