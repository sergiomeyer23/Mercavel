import { CHAVE_SESSAO_MAVI } from './cliente'

// Identificador da conversa: UUID aleatório que só liga mensagens do mesmo
// navegador. Não deriva de nada da pessoa ou do aparelho.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function ehIdDeSessao(valor: string | null | undefined): valor is string {
  return typeof valor === 'string' && UUID.test(valor)
}

function novoIdDeSessao(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // randomUUID só existe em https; no teste pelo IP da rede local, monta o v4 na mão.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

export function lerOuCriarSessao(armazenamento: Pick<Storage, 'getItem' | 'setItem'>): string {
  try {
    const guardada = armazenamento.getItem(CHAVE_SESSAO_MAVI)
    if (ehIdDeSessao(guardada)) return guardada
    const nova = novoIdDeSessao()
    armazenamento.setItem(CHAVE_SESSAO_MAVI, nova)
    return nova
  } catch {
    // armazenamento bloqueado: a sessão vale só enquanto a página está aberta
    return novoIdDeSessao()
  }
}
