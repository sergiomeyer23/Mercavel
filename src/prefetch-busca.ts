// Prefetch minúsculo do índice compacto de busca.
// Mantido propositalmente sem imports de dados ou lógica de busca para não pesar na home (/).

export const URL_INDICE_BUSCA = '/dados/busca-indice.json'

let requisicaoEmAndamento: Promise<string> | null = null

/**
 * Busca o texto JSON do índice compacto na rede, compartilhando a mesma promessa
 * entre o pré-carregamento (foco/toque no campo) e a abertura da página /busca.
 */
export function requisitarIndiceBuscaTexto(): Promise<string> {
  if (!requisicaoEmAndamento) {
    requisicaoEmAndamento = fetch(URL_INDICE_BUSCA, {
      cache: 'no-cache',
      headers: { Accept: 'application/json' },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.text()
      })
      .catch((erro: unknown) => {
        requisicaoEmAndamento = null
        throw erro
      })
  }
  return requisicaoEmAndamento
}

/** Dispara o download antecipado só ao focar/tocar/digitar no campo de busca. */
export function precarregarIndiceBusca(): void {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return
  void requisitarIndiceBuscaTexto().catch(() => {
    // erro tratado quando a pessoa efetivamente abrir /busca
  })
}

export function limparPrefetchIndiceBusca(): void {
  requisicaoEmAndamento = null
}
