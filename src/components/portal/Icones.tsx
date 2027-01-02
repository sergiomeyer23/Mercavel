// Ícones do portal (a home): SVGs desenhados aqui, sem biblioteca nem arquivo de imagem.
// Herdam a cor do texto (currentColor). As marcas das três plataformas ficam em components/brand.

interface IconeProps {
  className?: string
}

const base = { fill: 'none', 'aria-hidden': true, focusable: false } as const
const traco = { stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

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

export function IconeLista({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} d="M9 6h10M9 12h10M9 18h10" />
      <path {...traco} d="M4.5 6.5l1 1 2-2.2M4.5 12.5l1 1 2-2.2M4.5 18.5l1 1 2-2.2" />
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

export function IconeSeta({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} d="M4.5 12h15M13.5 6l6 6-6 6" />
    </svg>
  )
}

export function IconeVoltar({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} d="M19.5 12h-15M10.5 6l-6 6 6 6" />
    </svg>
  )
}

export function IconeEnviar({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} strokeWidth={2.2} d="M12 19.5v-15M5.5 11L12 4.5 18.5 11" />
    </svg>
  )
}

export function IconeAvancar({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} strokeWidth={2.2} d="M9 5.5l6.5 6.5L9 18.5" />
    </svg>
  )
}

export function IconeMais({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} strokeWidth={2.2} d="M12 5.5v13M5.5 12h13" />
    </svg>
  )
}

export function IconeMenos({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} strokeWidth={2.2} d="M5.5 12h13" />
    </svg>
  )
}

export function IconePrancheta({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <rect {...traco} x="5" y="4.5" width="14" height="16" rx="2" />
      <path {...traco} d="M9 4.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 4.5V6H9V4.5z" />
      <path {...traco} d="M8.5 11l.8.8 1.5-1.6M8.5 15.5l.8.8 1.5-1.6M13 11.2h3M13 15.7h3" />
    </svg>
  )
}

export function IconeSalvo({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} strokeWidth={2.2} d="M20.5 11a8.5 8.5 0 1 1-4.2-6.3" />
      <path {...traco} strokeWidth={2.2} d="M8.5 11.5l3.2 3.2L20 6.5" />
    </svg>
  )
}

export function IconeCofre({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M10.500 8.500h3.300c.6 0 1.100.1 1.700.3L18 7.500v2.800c.6.6 1 1.200 1.300 1.900H21v3.600h-1.900c-.4.700-1 1.300-1.700 1.800V20h-3v-1.500h-3.600V20h-3v-2.600c-1.500-1-2.400-2.500-2.400-4.100 0-2.700 2.300-4.800 5.100-4.800zm5.300 4.300a.9.900 0 1 0 0-1.800.9.900 0 0 0 0 1.800z"
      />
      <path {...traco} d="M11.500 2v4M9.700 4.500l1.800 1.700 1.800-1.700" />
    </svg>
  )
}

export function IconeEscudo({ className }: IconeProps) {
  return (
    <svg {...base} viewBox="0 0 24 24" className={className}>
      <path {...traco} d="M12 3.500l7 2.500v5.500c0 4.300-2.900 7.400-7 9-4.100-1.600-7-4.700-7-9V6z" />
      <path {...traco} d="M9 12l2.200 2.200L15.200 10" />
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
