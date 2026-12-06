// cálculos salvos da página de precificação (plano gratuito, só neste navegador).
// nada aqui sai do navegador do lojista: sem login, sem servidor, sem repositório.
// a interface é o que a área do lojista (módulo 3) precisaria guardar por conta.

export type CalculoSalvo = {
  id: string
  nome: string
  custo: number
  impostos: number // fração (8% = 0.08)
  despesas: number
  lucro: number
  preco: number
  criadoEm: string // ISO
}

export const LIMITE_SALVOS_GRATIS = 5

export function pareceCalculoSalvo(valor: unknown): valor is CalculoSalvo {
  const c = valor as Partial<CalculoSalvo> | null
  return (
    typeof c === 'object' &&
    c !== null &&
    typeof c.id === 'string' &&
    typeof c.nome === 'string' &&
    typeof c.custo === 'number' &&
    Number.isFinite(c.custo) &&
    typeof c.impostos === 'number' &&
    typeof c.despesas === 'number' &&
    typeof c.lucro === 'number' &&
    typeof c.preco === 'number' &&
    Number.isFinite(c.preco) &&
    typeof c.criadoEm === 'string'
  )
}

// o localStorage pode ter sido mexido à mão: só passa o que tem a forma de um cálculo salvo
export function validarSalvos(dados: unknown): CalculoSalvo[] {
  return Array.isArray(dados) ? dados.filter(pareceCalculoSalvo) : []
}

// o mais recente fica primeiro; no limite do plano gratuito, não adiciona
export function adicionarSalvo(
  lista: CalculoSalvo[],
  novo: CalculoSalvo,
): { lista: CalculoSalvo[]; limiteAtingido: boolean } {
  if (lista.length >= LIMITE_SALVOS_GRATIS) return { lista, limiteAtingido: true }
  return { lista: [novo, ...lista], limiteAtingido: false }
}
