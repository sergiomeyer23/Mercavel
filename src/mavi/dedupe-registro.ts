import type { RegistroConversa } from './registro-conversa'

// Segura a rajada de mensagens idênticas antes de virar linha em `mavi_conversas`.
// A memória é da instância do servidor: outra instância não sabe o que esta já viu.

export const JANELA_DEDUPE_REGISTRO_MS = 10_000

export interface DedupadorRegistro {
  deveGravar(registro: RegistroConversa, agoraMs: number): boolean
}

function chaveDoRegistro({ sessao_id, mensagem }: RegistroConversa): string {
  return `${sessao_id ?? 'sem-sessao'}\n${mensagem.trim().replace(/\s+/g, ' ')}`
}

export function criarDedupadorRegistro(janelaMs: number = JANELA_DEDUPE_REGISTRO_MS): DedupadorRegistro {
  const gravadoEmPorChave = new Map<string, number>()

  function podarVencidos(agoraMs: number): void {
    for (const [chave, gravadoEm] of gravadoEmPorChave) {
      if (agoraMs - gravadoEm >= janelaMs) gravadoEmPorChave.delete(chave)
    }
  }

  return {
    deveGravar(registro, agoraMs) {
      podarVencidos(agoraMs)
      const chave = chaveDoRegistro(registro)
      if (gravadoEmPorChave.has(chave)) return false
      gravadoEmPorChave.set(chave, agoraMs)
      return true
    },
  }
}
