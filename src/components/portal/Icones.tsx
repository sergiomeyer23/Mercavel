// Ícones do portal (a home): SVGs desenhados aqui, sem biblioteca nem arquivo de imagem.
// Os de traço herdam a cor do texto (currentColor); os das verticais têm as cores da marca de cada uma.

interface IconeProps {
  className?: string
}

const base = { fill: 'none', 'aria-hidden': true, focusable: false } as const
const traco = { stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

/** Marca do MERCAVEL: carrinho com uma linha de gráfico subindo dentro. */
export function MarcaMercavel({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 32 32" className={className}>
      <path stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="M3 6h3.5l3 15h14l2.5-10.5H8" />
      <circle cx="12" cy="26" r="1.9" fill="#fff" />
      <circle cx="22" cy="26" r="1.9" fill="#fff" />
      <path stroke="#10b981" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" d="M12 17.5l3.2-3.4 2.8 2.3 4.7-5.4" />
    </svg>
  )
}

export function IconeLupa({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <circle {...traco} cx="11" cy="11" r="6.5" />
      <path {...traco} d="M16 16l4.5 4.5" />
    </svg>
  )
}

export function IconeCesta({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} d="M5 9h14l-1.2 9.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 9z" />
      <path {...traco} d="M9 9V7.5a3 3 0 0 1 6 0V9" />
    </svg>
  )
}

export function IconePerfil({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <circle {...traco} cx="12" cy="8.5" r="3.6" />
      <path {...traco} d="M5 20c.6-3.6 3.5-5.6 7-5.6s6.4 2 7 5.6" />
    </svg>
  )
}

export function IconeMenu({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  )
}

export function IconeFechar({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}

export function IconeInfo({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <circle {...traco} cx="12" cy="12" r="8.5" />
      <path {...traco} d="M12 11v5M12 8h.01" />
    </svg>
  )
}

export function IconeCheck({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  )
}

/** Carrinho do Mercavel, em verde esmeralda. */
export function IconeCarrinhoVerde({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <path stroke="#10b981" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" d="M5 9h6l5 22h22l5-16H12" />
      <circle cx="19" cy="39" r="3" stroke="#10b981" strokeWidth="3" />
      <circle cx="35" cy="39" r="3" stroke="#10b981" strokeWidth="3" />
    </svg>
  )
}

/** Bomba de combustível nas cores da Petrobras (verde #008542 e amarelo #FDB913). */
export function IconeBombaPetrobras({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <rect x="9" y="6" width="19" height="35" rx="3" fill="#008542" />
      <rect x="13" y="11" width="11" height="8" rx="1.5" fill="#FDB913" />
      <path stroke="#FDB913" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" d="M6 41h25M28 17h3.5a3 3 0 0 1 3 3v11a3 3 0 0 0 6 0V15.5l-4.5-4.5" />
    </svg>
  )
}

/** Cápsula em vermelho e branco. */
export function IconeCapsula({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 48 48" className={className}>
      <g transform="rotate(-45 24 24)">
        <path d="M24 15H14a9 9 0 0 0 0 18h10z" fill="#ef4444" />
        <path d="M24 15h10a9 9 0 0 1 0 18H24z" fill="#fff" />
        <rect x="5" y="15" width="38" height="18" rx="9" stroke="#fff" strokeWidth="2.2" />
      </g>
    </svg>
  )
}
