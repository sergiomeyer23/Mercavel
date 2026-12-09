import { useId } from 'react'

// Linha de tendência em SVG, sem biblioteca. Recebe a série já pronta (números reais); com menos de
// 2 pontos não desenha nada. A curva é suavizada (Catmull-Rom -> Bézier), sem brilho nem sombra.

const L = 120
const A = 40
const MARGEM = 3

function caminho(pontos: [number, number][]): string {
  const p = (i: number) => pontos[Math.min(Math.max(i, 0), pontos.length - 1)]
  let d = `M${pontos[0][0].toFixed(1)} ${pontos[0][1].toFixed(1)}`
  for (let i = 0; i < pontos.length - 1; i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return d
}

export default function Sparkline({ valores, descricao, className }: { valores: number[]; descricao: string; className?: string }) {
  const id = useId()
  if (valores.length < 2) return null
  const min = Math.min(...valores)
  const max = Math.max(...valores)
  const faixa = max - min || 1
  const pontos: [number, number][] = valores.map((v, i) => [
    MARGEM + (i / (valores.length - 1)) * (L - 2 * MARGEM),
    A - MARGEM - ((v - min) / faixa) * (A - 2 * MARGEM),
  ])
  const linha = caminho(pontos)
  const ultimo = pontos[pontos.length - 1]
  return (
    <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label={descricao} className={className}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#10b981" stopOpacity="0.22" />
          <stop offset="1" stopColor="#10b981" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${linha} L${ultimo[0].toFixed(1)} ${A} L${pontos[0][0].toFixed(1)} ${A} Z`} fill={`url(#${id})`} />
      <path d={linha} stroke="#10b981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx={ultimo[0]} cy={ultimo[1]} r="2.6" fill="#10b981" />
    </svg>
  )
}
