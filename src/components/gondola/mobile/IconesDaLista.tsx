interface PropsDoIcone {
  className?: string
}

const base = { fill: 'none', 'aria-hidden': true, focusable: false, viewBox: '0 0 24 24' } as const
const traco = {
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export function IconeCompartilhar({ className }: PropsDoIcone) {
  return (
    <svg {...base} className={className}>
      <path {...traco} d="M11 5H7a3 3 0 0 0-3 3v9a3 3 0 0 0 3 3h9a3 3 0 0 0 3-3v-1" />
      <path {...traco} d="M14 4l6.5 5.5L14 15v-3.2c-3 0-4.9 1-6 3.2.3-4.3 2.6-7.3 6-7.700V4z" />
    </svg>
  )
}

export function IconeTresPontos({ className }: PropsDoIcone) {
  return (
    <svg {...base} className={className} fill="currentColor">
      <circle cx="12" cy="5" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="12" cy="19" r="2" />
    </svg>
  )
}

export function IconeChevronBaixo({ className }: PropsDoIcone) {
  return (
    <svg {...base} className={className}>
      <path {...traco} strokeWidth={2.4} d="M6 9.5l6 6 6-6" />
    </svg>
  )
}

export function IconeLixeira({ className }: PropsDoIcone) {
  return (
    <svg {...base} className={className}>
      <path
        {...traco}
        d="M4.5 7h15M9.5 7V4.500h5V7M6.5 7l.8 12.500h9.400L17.5 7M10 10.500v5.500M14 10.500v5.5"
      />
    </svg>
  )
}

export function IconeEtiqueta({ className }: PropsDoIcone) {
  return (
    <svg {...base} className={className}>
      <path {...traco} d="M12.5 4H20v7.500l-8.5 8.500L4 12.5 12.5 4z" />
      <circle cx="16.2" cy="7.8" r="1.2" fill="currentColor" />
    </svg>
  )
}

export function IconeAlternar({ className }: PropsDoIcone) {
  return (
    <svg {...base} className={className}>
      <path {...traco} d="M4 8.500h15M15.5 5l3.5 3.5-3.5 3.500M20 15.500H5M8.5 12L5 15.5 8.5 19" />
    </svg>
  )
}
