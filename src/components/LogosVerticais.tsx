// Logos das três verticais (carrinho, bomba de combustível e comprimido) e o nome em duas cores.
// São SVGs desenhados aqui, sem arquivo de imagem: mudam de tamanho sem perder qualidade e herdam a
// cor do texto (`currentColor`) nos traços, então funcionam no fundo escuro dos cartões da home.

interface IconeProps {
  className?: string
}

const base = { viewBox: '0 0 48 48', fill: 'none', 'aria-hidden': true, focusable: false } as const
const traco = { stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export function IconeMercavel({ className }: IconeProps) {
  return (
    <svg {...base} className={className}>
      <path {...traco} d="M4 8h6l5 22h22l5-16H12" />
      <circle cx="18" cy="39" r="3.2" stroke="#2FBF71" strokeWidth="3" />
      <circle cx="34" cy="39" r="3.2" stroke="#2FBF71" strokeWidth="3" />
    </svg>
  )
}

export function IconeBombaVel({ className }: IconeProps) {
  return (
    <svg {...base} className={className}>
      <path {...traco} d="M10 41V9a3 3 0 0 1 3-3h14a3 3 0 0 1 3 3v32M7 41h26" />
      <path {...traco} d="M30 17h3a3 3 0 0 1 3 3v12a3 3 0 0 0 6 0V16l-5-5" />
      <path d="M20 19c-3.2 4.4-4.6 6.6-4.6 8.8a4.6 4.6 0 0 0 9.2 0c0-2.2-1.4-4.4-4.6-8.8z" fill="#22C55E" />
    </svg>
  )
}

export function IconeMedivel({ className }: IconeProps) {
  return (
    <svg {...base} className={className}>
      <g transform="rotate(-45 24 24)">
        <path d="M24 15H14a9 9 0 0 0 0 18h10z" fill="#2563EB" />
        <path d="M24 15h10a9 9 0 0 1 0 18H24z" fill="#FFFFFF" />
        <rect x="5" y="15" width="38" height="18" rx="9" stroke="#FFFFFF" strokeWidth="2.4" />
      </g>
    </svg>
  )
}

/** Megafone do aviso de novidades. */
export function IconeNovidades({ className }: IconeProps) {
  return (
    <svg {...base} className={className}>
      <path d="M8 19h6l17-9v28l-17-9H8a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z" fill="#22C55E" />
      <path d="M13 29l2 9h5l-2-8" fill="#22C55E" />
      <path stroke="#86EFAC" strokeWidth="2.6" strokeLinecap="round" d="M37 16l4-3M38 24h5M37 32l4 3" />
    </svg>
  )
}

const NOMES = {
  mercavel: { inicio: 'Merca', fim: 'vel', corFim: 'text-marca-400' },
  bombavel: { inicio: 'Bomba', fim: 'Vel', corFim: 'text-green-400' },
  medivel: { inicio: 'Medi', fim: 'vel', corFim: 'text-blue-400' },
} as const

/** Nome da vertical em duas cores (ex.: "Bomba" branco + "Vel" verde), pensado para fundo escuro. */
export function NomeVertical({ id, className }: { id: keyof typeof NOMES; className?: string }) {
  const n = NOMES[id]
  return (
    <span className={className}>
      {n.inicio}
      <span className={n.corFim}>{n.fim}</span>
    </span>
  )
}

export const ICONES = { mercavel: IconeMercavel, bombavel: IconeBombaVel, medivel: IconeMedivel } as const
