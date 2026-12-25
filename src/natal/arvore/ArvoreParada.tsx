import { BRANDS } from '../../components/brand/brand-config'
import { sorteio } from '../sorteio'
import { COR_DA_LUZ, distribuirLuzes } from './luzes'
import type { LuzesDaArvore, TipoDeLuz } from './luzes'

// A árvore desenhada em SVG: aparece antes de a árvore em 3D carregar e fica no lugar dela quando o aparelho
// não tem WebGL. As contas são arredondadas, pra o servidor e o navegador desenharem a mesma coisa.

const n1 = (v: number) => Math.round(v * 10) / 10

const TOPO = 104
const ALTURA = 432
const VOLTAS = 7
const CENTRO = 240

/** um ponto da espiral de luzes: t vai de 0 (ponta) a 1 (base) */
function naEspiral(t: number) {
  const raio = 10 + 196 * t
  const angulo = VOLTAS * 2 * Math.PI * Math.pow(t, 0.82)
  const frente = Math.sin(angulo)
  return { x: CENTRO + raio * Math.cos(angulo), y: TOPO + ALTURA * t + raio * 0.17 * frente, frente }
}

/** n pontos com a mesma distância entre si ao longo do fio (senão as luzes se amontoam na ponta) */
function pontosIguais(quantos: number, folga = 0.5) {
  const passos = 2400
  const acumulado = [0]
  let antes = naEspiral(0)
  for (let i = 1; i <= passos; i++) {
    const p = naEspiral(i / passos)
    acumulado.push(acumulado[i - 1]! + Math.hypot(p.x - antes.x, p.y - antes.y))
    antes = p
  }
  const total = acumulado[passos]!
  let i = 0
  return Array.from({ length: quantos }, (_, k) => {
    const alvo = ((k + folga) / quantos) * total
    while (acumulado[i]! < alvo) i++
    return { ...naEspiral(i / passos), t: i / passos }
  })
}

export default function ArvoreParada({
  luzes,
  className = '',
}: {
  luzes: LuzesDaArvore
  className?: string
}) {
  const tipos = distribuirLuzes(luzes)
  const grandes = pontosIguais(tipos.length)
  // 110 luzinhas e 180 passos mantêm o desenho igual com ~70% menos nós e bytes no HTML SSR
  const miudas = pontosIguais(110, 0.2)
  const rnd = sorteio(77)
  const { simbolo } = BRANDS.mercavel

  // o fio vira trechos de frente (claros) e de trás (apagados): é o que dá o volume
  const trechos: { d: string; frente: boolean }[] = []
  for (let i = 0; i <= 180; i++) {
    const p = naEspiral(i / 180)
    const frente = p.frente > -0.12
    const ponto = `${n1(p.x)} ${n1(p.y)}`
    const ultimo = trechos.at(-1)
    if (ultimo && ultimo.frente === frente) ultimo.d += `L${ponto}`
    else {
      if (ultimo) ultimo.d += `L${ponto}`
      trechos.push({ d: `M${ponto}`, frente })
    }
  }

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 480 600"
      className={'arvore overflow-visible ' + className}
    >
      <defs>
        {(Object.keys(COR_DA_LUZ) as TipoDeLuz[]).map((t) => (
          <radialGradient key={t} id={`halo-${t}`}>
            <stop offset="0" stopColor={COR_DA_LUZ[t]} stopOpacity=".85" />
            <stop offset=".3" stopColor={COR_DA_LUZ[t]} stopOpacity=".28" />
            <stop offset="1" stopColor={COR_DA_LUZ[t]} stopOpacity="0" />
          </radialGradient>
        ))}
        <radialGradient id="chao">
          <stop offset="0" stopColor="#FFC760" stopOpacity=".5" />
          <stop offset=".55" stopColor="#FFB547" stopOpacity=".14" />
          <stop offset="1" stopColor="#FFB547" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="corpo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d3a2b" stopOpacity=".55" />
          <stop offset="1" stopColor="#04120e" stopOpacity=".82" />
        </linearGradient>
      </defs>

      <ellipse cx={CENTRO} cy="546" rx="236" ry="46" fill="url(#chao)" />
      <path
        d={`M${CENTRO} 92C262 220 372 430 448 540C380 584 100 584 32 540C108 430 218 220 ${CENTRO} 92Z`}
        fill="url(#corpo)"
      />

      {trechos.map((t, i) => (
        <path
          key={i}
          d={t.d}
          fill="none"
          stroke="#FFD98A"
          strokeWidth={t.frente ? 1.3 : 0.8}
          strokeOpacity={t.frente ? 0.5 : 0.14}
        />
      ))}

      {[0, 1, 2, 3].map((g) => (
        <g key={g} className={`luz-miuda luz-g${g}`} fill="#FFE3A3">
          {miudas.map((p, i) => {
            const brilho = rnd()
            if (i % 4 !== g) return null
            const dx = (brilho - 0.5) * 9
            return (
              <circle
                key={i}
                cx={n1(p.x + dx)}
                cy={n1(p.y + dx * 0.7)}
                r={p.frente > -0.12 ? n1(1 + brilho * 1.3) : 0.8}
                opacity={p.frente > -0.12 ? 0.95 : 0.3}
              />
            )
          })}
        </g>
      ))}

      {grandes.map((p, i) => {
        const tipo = tipos[i]!
        const tras = p.frente < -0.12
        return (
          // de baixo pra cima, uma por uma, quando a árvore acende
          <g key={i} className="luz-grande" style={{ '--ordem': grandes.length - i } as React.CSSProperties}>
            <circle cx={n1(p.x)} cy={n1(p.y)} r={tras ? 13 : 23} fill={`url(#halo-${tipo})`} />
            <circle cx={n1(p.x)} cy={n1(p.y)} r={tras ? 3 : 5.6} fill={COR_DA_LUZ[tipo]} />
            {!tras && <circle cx={n1(p.x - 1.4)} cy={n1(p.y - 1.6)} r="2" fill="#fff" fillOpacity=".85" />}
          </g>
        )
      })}

      <g className="ponteira">
        <circle cx={CENTRO} cy="58" r="86" fill="url(#halo-posto)" />
        <path
          d="M240 -14L249 38L292 14L262 53L314 62L262 71L292 110L249 86L240 138L231 86L188 110L218 71L166 62L218 53L188 14L231 38Z"
          fill="#FFD36B"
        />
        <svg x="211" y="33" width="58" height="58" viewBox={simbolo.viewBox}>
          <circle cx="323" cy="194" r="150" fill="#FFD36B" />
          <path fillRule="evenodd" d={simbolo.d} fill="#0B3B2C" />
        </svg>
      </g>
    </svg>
  )
}
