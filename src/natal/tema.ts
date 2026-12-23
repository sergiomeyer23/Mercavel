// Tema de Natal da home: temporário, liga e desliga sem mexer no resto do site.
//
// - No ar: 'arvore', escolhida em MODELO_NO_AR. NEXT_PUBLIC_NATAL_MODELO troca (iluminada | ceia | presente | arvore) ou desliga (nenhum).
// - Data: fora de INICIO..FIM a home volta ao normal sozinha, sem publicar de novo.
// - Prévia (só em `npm run dev` ou com NEXT_PUBLIC_NATAL_PREVIA=1): /?natal=1, /?natal=2, /?natal=3, /?natal=4 e /?natal=0 (sem tema).
// - Para remover de vez: apague src/natal e o que importa dela em src/telas/Portal.tsx e src/servidor-portal.ts.

export const MODELOS = ['iluminada', 'ceia', 'presente', 'arvore'] as const
export type Modelo = (typeof MODELOS)[number]

export const INICIO = '2026-12-22T00:00:00-03:00'
/** a partir deste instante o tema some sozinho */
export const FIM = '2027-01-02T00:00:00-03:00'

export function lerModelo(valor: string | undefined): Modelo | null {
  return MODELOS.find((m) => m === valor) ?? null
}

export const MODELO_NO_AR = lerModelo(process.env.NEXT_PUBLIC_NATAL_MODELO ?? 'arvore')
export const PREVIA_LIGADA =
  process.env.NODE_ENV === 'development' || process.env.NEXT_PUBLIC_NATAL_PREVIA === '1'

/** o modelo configurado, só enquanto a data vale */
export function modeloNaData(modelo: Modelo | null, agora: Date): Modelo | null {
  const t = agora.getTime()
  return t >= Date.parse(INICIO) && t < Date.parse(FIM) ? modelo : null
}

/** ?natal=1..4 escolhe o modelo, ?natal=0 desliga; undefined = o endereço não pede nada */
export function modeloDoEndereco(busca: string): Modelo | null | undefined {
  const valor = new URLSearchParams(busca).get('natal')
  if (valor === null) return undefined
  return MODELOS[Number(valor) - 1] ?? null
}
