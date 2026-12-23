import { BrandName } from '../components/brand/BrandLogo'
import type { Theme } from '../components/brand/BrandLogo'
import { BRANDS } from '../components/brand/brand-config'
import { sorteio } from './sorteio'
import type { Modelo } from './tema'

// Desenhos do tema de Natal, todos em SVG feito aqui (sem imagem de banco). As contas são determinísticas e
// arredondadas, pra o servidor e o navegador desenharem exatamente a mesma coisa.

const n1 = (v: number) => Math.round(v * 10) / 10

const decorativo = { 'aria-hidden': true, focusable: false } as const

// ---------------------------------------------------------------------------
// Logo: o símbolo e o nome oficiais, com um enfeite por cima
// ---------------------------------------------------------------------------

const ESTRELA = (
  <g>
    <path
      d="M325 -34L339 14L387 28L339 42L325 90L311 42L263 28L311 14Z"
      fill="#FFD36B"
      stroke="#0b1114"
      strokeWidth="9"
      strokeLinejoin="round"
      paintOrder="stroke"
    />
  </g>
)

const ENFEITE: Record<Modelo, React.ReactNode> = {
  iluminada: ESTRELA,
  arvore: ESTRELA,
  ceia: (
    <g stroke="#0c2f21" strokeWidth="9" paintOrder="stroke" strokeLinejoin="round">
      <path
        d="M388 92C352 88 330 62 326 24C346 34 356 28 366 20C372 36 386 38 398 34C392 56 398 74 388 92Z"
        fill="#7FD08A"
      />
      <path
        d="M396 92C400 56 424 34 462 28C454 48 460 58 468 68C452 74 450 88 454 100C432 94 414 102 396 92Z"
        fill="#A5E3A0"
      />
      <circle cx="378" cy="98" r="17" fill="#FF5A5F" />
      <circle cx="408" cy="104" r="17" fill="#E8323F" />
      <circle cx="394" cy="78" r="16" fill="#FF7A78" />
    </g>
  ),
  presente: (
    <g transform="rotate(16 384 86)">
      <path
        d="M308 78C316 14 352 -30 408 -34C452 -36 488 -8 500 38C478 24 462 26 452 40C456 54 458 66 458 78Z"
        fill="#D3202F"
      />
      <rect x="292" y="62" width="184" height="42" rx="21" fill="#fff" stroke="#E7D6BC" strokeWidth="5" />
      <circle cx="502" cy="48" r="23" fill="#fff" stroke="#E7D6BC" strokeWidth="5" />
    </g>
  ),
}

export function LogoDeNatal({
  modelo,
  size = 34,
  theme = 'dark',
}: {
  modelo: Modelo
  size?: number
  theme?: Theme
}) {
  const { cor, simbolo } = BRANDS.mercavel
  return (
    <span role="img" aria-label="Mercavel" className="inline-flex items-center gap-2.5 sm:gap-3">
      <svg
        {...decorativo}
        viewBox={simbolo.viewBox}
        width={size}
        height={size}
        className="shrink-0 overflow-visible"
      >
        <path fillRule="evenodd" d={simbolo.d} fill={cor} />
        {ENFEITE[modelo]}
      </svg>
      <BrandName brand="mercavel" size={size} theme={theme} />
    </span>
  )
}

// ---------------------------------------------------------------------------
// Modelo 1: varal de lâmpadas e a cidade provisória
// ---------------------------------------------------------------------------

/** Varal de lâmpadas: um vão se repete na largura toda (não estica no monitor largo). */
export function VaralDeLuzes({ className = '' }: { className?: string }) {
  const largura = 360
  const queda = 46
  const lampadas = Array.from({ length: 9 }, (_, i) => {
    const t = (i + 0.5) / 9
    return { x: n1(t * largura), y: n1(4 * queda * t * (1 - t)), grupo: i % 3 }
  })
  return (
    <svg {...decorativo} className={'pointer-events-none ' + className} width="100%" height="92">
      <defs>
        <radialGradient id="halo-varal">
          <stop offset="0" stopColor="#FFD27A" stopOpacity=".75" />
          <stop offset=".35" stopColor="#FFB547" stopOpacity=".26" />
          <stop offset="1" stopColor="#FFB547" stopOpacity="0" />
        </radialGradient>
        <pattern id="vao" width={largura} height="92" patternUnits="userSpaceOnUse">
          <path
            d={`M0 0Q${largura / 2} ${queda * 2} ${largura} 0`}
            fill="none"
            stroke="#5a4a33"
            strokeWidth="2.4"
          />
          {lampadas.map((l) => (
            <g key={l.x} transform={`translate(${l.x} ${l.y})`}>
              <circle r="26" cy="13" fill="url(#halo-varal)" />
              <rect x="-2.6" y="-1" width="5.2" height="7" rx="1" fill="#2a211a" />
              <path d="M-3 6C-6.6 10 -6 19 0 20C6 19 6.6 10 3 6Z" fill="#FFE9B8" />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="92" fill="url(#vao)" />
    </svg>
  )
}

/** Cidade provisória: três camadas de prédios com janelas acesas. Sai quando a imagem 1 entra na pasta. */
export function CidadeProvisoria({ className = '' }: { className?: string }) {
  const rnd = sorteio(31)
  const L = 1600
  const camadas = [
    { base: 330, alto: 150, larg: 64, cor: '#3b2f63', janela: 0.12 },
    { base: 360, alto: 190, larg: 78, cor: '#231f47', janela: 0.3 },
    { base: 400, alto: 150, larg: 104, cor: '#120f2b', janela: 0.42 },
  ].map((c) => {
    let predios = ''
    let janelas = ''
    for (let x = -20; x < L;) {
      const w = c.larg * (0.6 + rnd() * 0.8)
      // mais baixo no meio: abre o céu
      const vale = 0.45 + 0.55 * Math.min(1, Math.abs(x + w / 2 - L / 2) / 520)
      const h = c.alto * (0.35 + rnd() * 0.65) * vale
      const y = c.base - h
      predios += `M${n1(x)} 460V${n1(y)}h${n1(w)}V460z`
      for (let jy = y + 12; jy < c.base + 20; jy += 15)
        for (let jx = x + 9; jx < x + w - 10; jx += 13)
          if (rnd() < c.janela) janelas += `M${n1(jx)} ${n1(jy)}h5v7h-5z`
      x += w + rnd() * 10
    }
    return { ...c, predios, janelas }
  })
  const borroes = Array.from({ length: 34 }, () => ({
    x: n1(rnd() * L),
    y: n1(300 + rnd() * 150),
    r: n1(5 + rnd() * 17),
    cor: ['#FFD27A', '#FFB547', '#FF7A84', '#7DF0CF'][Math.floor(rnd() * 4)]!,
    o: n1(0.3 + rnd() * 0.5),
  }))
  return (
    <svg {...decorativo} viewBox={`0 0 ${L} 460`} preserveAspectRatio="xMidYMax slice" className={className}>
      {camadas.map((c) => (
        <g key={c.cor}>
          <path d={c.predios} fill={c.cor} />
          <path d={c.janelas} fill="#FFCF7A" fillOpacity="1" />
        </g>
      ))}
      {borroes.map((b, i) => (
        <circle key={i} cx={b.x} cy={b.y} r={b.r} fill={b.cor} fillOpacity={b.o} />
      ))}
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Modelo 2: mesa provisória
// ---------------------------------------------------------------------------

/** Mesa provisória, vista de cima: travessas e pratos vazios sobre a toalha. Sai quando a imagem 1 entra. */
export function MesaProvisoria({ className = '' }: { className?: string }) {
  const pratos = [
    { x: 330, y: 330, r: 178 },
    { x: 78, y: 118, r: 104 },
    { x: 590, y: 104, r: 118 },
    { x: 86, y: 560, r: 112 },
    { x: 578, y: 588, r: 126 },
    { x: 322, y: 760, r: 96 },
    { x: 320, y: 40, r: 74 },
  ]
  return (
    <svg {...decorativo} viewBox="0 0 660 800" preserveAspectRatio="xMidYMid slice" className={className}>
      <defs>
        <radialGradient id="prato-provisorio">
          <stop offset="0" stopColor="#fffdf8" />
          <stop offset=".7" stopColor="#f6efe0" />
          <stop offset=".72" stopColor="#d8ccb4" />
          <stop offset=".76" stopColor="#fbf6ea" />
          <stop offset=".91" stopColor="#fbf6ea" />
          <stop offset=".915" stopColor="#c4973f" />
          <stop offset=".95" stopColor="#c4973f" />
          <stop offset=".955" stopColor="#fffdf8" />
        </radialGradient>
        <radialGradient id="sombra-provisoria">
          <stop offset=".72" stopColor="#03150d" stopOpacity=".55" />
          <stop offset="1" stopColor="#03150d" stopOpacity="0" />
        </radialGradient>
      </defs>
      {pratos.map((p) => (
        <g key={`${p.x}-${p.y}`}>
          <circle cx={p.x + 6} cy={p.y + 16} r={p.r * 1.16} fill="url(#sombra-provisoria)" />
          <circle cx={p.x} cy={p.y} r={p.r} fill="url(#prato-provisorio)" />
        </g>
      ))}
    </svg>
  )
}

// ---------------------------------------------------------------------------
// Modelo 3: papel de presente com os símbolos das três marcas, e o laço das caixas
// ---------------------------------------------------------------------------

export function PapelDePresente({ className = '' }: { className?: string }) {
  const lado = 168
  const figuras = [
    { b: BRANDS.mercavel, x: 14, y: 16, g: -10 },
    { b: BRANDS.bombavel, x: 98, y: 30, g: 8 },
    { b: BRANDS.medivel, x: 30, y: 100, g: 10 },
  ]
  return (
    <svg {...decorativo} width="100%" height="100%" className={className}>
      <defs>
        <pattern
          id="papel"
          width={lado}
          height={lado}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-8)"
        >
          {figuras.map(({ b, x, y, g }) => (
            <g key={b.nome} transform={`rotate(${g} ${x + 24} ${y + 24})`}>
              <svg x={x} y={y} width="48" height="48" viewBox={b.simbolo.viewBox}>
                <path fillRule="evenodd" d={b.simbolo.d} fill="#8E0F1F" />
              </svg>
            </g>
          ))}
          <path d="M124 104l5 15 15 5-15 5-5 15-5-15-15-5 15-5z" fill="#8E0F1F" />
          <circle cx="84" cy="88" r="4" fill="#8E0F1F" />
          <circle cx="160" cy="8" r="4" fill="#8E0F1F" />
          <circle cx="4" cy="88" r="3" fill="#8E0F1F" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#papel)" />
    </svg>
  )
}

/** as cores vêm do CSS da caixa: --fita, --fita-2 (dobra) e --fita-3 (fundo da dobra) */
export function Laco({ className = '' }: { className?: string }) {
  const metade = (
    <g>
      <path d="M170 128L104 236L140 222L158 250L190 140Z" fill="var(--fita-2)" />
      <path d="M104 236L118 213L146 209L140 222Z" fill="var(--fita-3)" />
      <path d="M180 112C140 40 58 2 26 44C-2 84 34 158 180 126Z" fill="var(--fita)" />
      <path d="M168 110C134 74 78 46 60 70C46 94 82 128 168 118Z" fill="var(--fita-3)" />
      <path d="M168 110C134 82 90 62 74 78C96 72 134 92 168 114Z" fill="var(--fita-2)" />
      <path d="M26 44C14 70 24 104 60 122C36 98 32 70 44 44C38 38 32 38 26 44Z" fill="var(--fita-2)" />
    </g>
  )
  return (
    <svg {...decorativo} viewBox="0 0 360 254" className={'pointer-events-none ' + className}>
      {metade}
      <g transform="translate(360 0) scale(-1 1)">{metade}</g>
      <rect x="150" y="90" width="60" height="58" rx="17" fill="var(--fita)" />
      <path
        d="M164 92C158 108 158 130 164 146M196 92C202 108 202 130 196 146"
        stroke="var(--fita-3)"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
    </svg>
  )
}
