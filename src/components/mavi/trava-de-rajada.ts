export const JANELA_RAJADA_MS = 1000

export interface TravaDeRajada {
  permitir(assinatura: string, agoraMs?: number): boolean
}

/** Barra a repetição da última ação aceita dentro da janela; ação diferente passa sempre. */
export function criarTravaDeRajada(janelaMs: number = JANELA_RAJADA_MS): TravaDeRajada {
  let ultima: { assinatura: string; aceitaEm: number } | null = null

  return {
    permitir(assinatura, agoraMs = Date.now()) {
      // O clique barrado não renova a janela: quem insiste volta a ser atendido.
      if (ultima?.assinatura === assinatura && agoraMs - ultima.aceitaEm < janelaMs) return false
      ultima = { assinatura, aceitaEm: agoraMs }
      return true
    },
  }
}
