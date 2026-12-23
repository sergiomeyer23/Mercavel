import { montarCena } from './cena'
import type { CenaDaArvore, OpcoesDaCena } from './cena'

// O palco da árvore: cuida do tempo (giro, piscar, acender e apagar), do arraste e de quando desenhar.
// Fora da tela, com a aba oculta ou em pausa, nada é desenhado.

const VOLTA = Math.PI * 2
/** uma volta completa da árvore, em segundos */
const SEGUNDOS_POR_VOLTA = 20
const ACENDER = 2.4
const APAGAR = 0.7
/** com a frente aqui, a última lâmpada da ponta já está cheia */
const TUDO_ACESO = 1.3
/** o que cortar, em ordem, quando o aparelho não acompanha: nitidez primeiro, galhos depois */
const NIVEIS = [
  { densidade: 2, galhos: 1 },
  { densidade: 1.5, galhos: 1 },
  { densidade: 1.25, galhos: 0.8 },
  { densidade: 1, galhos: 0.6 },
]
const QUADROS_POR_MEDIDA = 45

export interface OpcoesDoPalco extends Omit<OpcoesDaCena, 'canvas'> {
  /** a caixa que contém o canvas: dá o tamanho e diz se está na tela */
  caixa: HTMLElement
  /** onde o dedo ou o mouse arrasta */
  pega: HTMLElement
  acesa: boolean
  parada: boolean
  /** o primeiro quadro está pronto */
  aoAparecer: () => void
  /** a placa de vídeo falhou ou o aparelho não acompanha: volte para a árvore parada */
  aoDesistir: () => void
}

export interface Palco {
  acender(acesa: boolean): void
  /** sem movimento: a árvore só muda quando alguém arrasta, acende ou apaga */
  parar(parada: boolean): void
  desmontar(): void
}

const suave = (t: number) => t * t * (3 - 2 * t)

export function montarPalco(opcoes: OpcoesDoPalco): Palco {
  const { caixa, pega, luzes, simbolo, semPlaca, aoAparecer, aoDesistir } = opcoes
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'display:block;width:100%;height:100%'
  const cena: CenaDaArvore = montarCena({ canvas, luzes, simbolo, semPlaca })
  caixa.append(canvas)

  const fim = new AbortController()
  const calmo = matchMedia('(prefers-reduced-motion: reduce)')
  let { acesa, parada } = opcoes
  let fase = 0
  let giro = 0
  let impulso = 0
  /** quanto do acender já passou, de 0 (apagada) a 1 (tudo aceso) */
  let luz = acesa && calmo.matches ? 1 : 0
  let pronta = false
  let naTela = true
  let pedido = 0
  let antes = 0
  let nivel = 0
  let medidos = 0
  let somados = 0

  const quieta = () => parada || calmo.matches

  const medir = () => {
    const { clientWidth, clientHeight } = caixa
    if (!clientWidth || !clientHeight) return
    const { densidade, galhos } = NIVEIS[nivel]!
    cena.medir(clientWidth, clientHeight, Math.min(devicePixelRatio, densidade))
    cena.galhos(galhos)
    // trocar o tamanho limpa o canvas: desenha já, senão pisca
    if (pronta) pintar()
  }

  const pintar = () => {
    // a luz sobe do pé até a ponta; a estrela acende por último, com um clarão que assenta
    const subida = Math.min(1, luz / 0.8)
    const daEstrela = Math.max(0, (luz - 0.74) / 0.26)
    const clarao = acesa ? 0.55 * Math.sin(Math.PI * daEstrela) : 0
    cena.desenhar({
      fase,
      giro,
      frente: TUDO_ACESO * (0.35 * subida + 0.65 * suave(subida)),
      estrela: suave(daEstrela) + clarao,
    })
  }

  /** aparelho lento: desce um nível; no último, se ainda engasgar, desiste */
  const vigiar = (dt: number) => {
    somados += dt
    if (++medidos < QUADROS_POR_MEDIDA) return
    const media = somados / medidos
    medidos = somados = 0
    if (media < 1 / 42) return
    if (nivel < NIVEIS.length - 1) {
      nivel++
      medir()
    } else if (media > 1 / 14) aoDesistir()
  }

  const passo = (agora: number) => {
    pedido = 0
    const passou = agora - antes
    // tela de 90 ou 120 Hz: perto de 60 quadros por segundo já basta
    if (antes && passou < 11) return agendar()
    const seguido = antes > 0 && passou < 250
    // depois de uma pausa o tempo continua de onde estava, sem pulo
    const dt = seguido ? passou / 1000 : 1 / 60
    antes = agora

    const alvo = acesa ? 1 : 0
    const acendendo = luz !== alvo
    if (acendendo) {
      const anda = dt / (acesa ? ACENDER : APAGAR)
      luz = calmo.matches ? alvo : acesa ? Math.min(1, luz + anda) : Math.max(0, luz - anda)
    }
    if (!quieta()) {
      fase += dt / SEGUNDOS_POR_VOLTA
      if (!arrastando) giro += (dt * VOLTA) / SEGUNDOS_POR_VOLTA
    }
    if (!arrastando && impulso) {
      giro += impulso * dt
      impulso *= Math.exp(-2.6 * dt)
      if (Math.abs(impulso) < 0.02 || calmo.matches) impulso = 0
    }

    pintar()
    if (seguido) vigiar(dt)
    if (!quieta() || luz !== alvo || impulso) agendar()
    else antes = 0
  }

  const agendar = () => {
    if (!pedido && pronta && naTela && !document.hidden) pedido = requestAnimationFrame(passo)
  }
  const descansar = () => {
    cancelAnimationFrame(pedido)
    pedido = antes = medidos = somados = 0
  }

  // ---- arraste: só na horizontal; o gesto vertical continua rolando a página (touch-action: pan-y)
  let arrastando = false
  let ultimoX = 0
  let ultimoT = 0
  const { signal } = fim
  pega.addEventListener(
    'pointerdown',
    (e) => {
      if (!pronta || !e.isPrimary || e.button !== 0) return
      arrastando = true
      impulso = 0
      ultimoX = e.clientX
      ultimoT = e.timeStamp
      pega.setPointerCapture(e.pointerId)
    },
    { signal },
  )
  pega.addEventListener(
    'pointermove',
    (e) => {
      if (!arrastando || !e.isPrimary) return
      const angulo = ((e.clientX - ultimoX) / pega.clientWidth) * 3.4
      const dt = Math.max(8, e.timeStamp - ultimoT) / 1000
      giro += angulo
      impulso = impulso * 0.6 + Math.max(-7, Math.min(7, angulo / dt)) * 0.4
      ultimoX = e.clientX
      ultimoT = e.timeStamp
      agendar()
    },
    { signal },
  )
  const soltar = (e: PointerEvent) => {
    if (!arrastando || !e.isPrimary) return
    arrastando = false
    // parou o dedo antes de soltar, ou a página começou a rolar: sem embalo
    if (e.type === 'pointercancel' || e.timeStamp - ultimoT > 90) impulso = 0
    agendar()
  }
  pega.addEventListener('pointerup', soltar, { signal })
  pega.addEventListener('pointercancel', soltar, { signal })

  // ---- quando desenhar
  const vigiaDaTela = new IntersectionObserver(([e]) => {
    naTela = e!.isIntersecting
    if (naTela) agendar()
    else descansar()
  })
  vigiaDaTela.observe(caixa)
  const vigiaDoTamanho = new ResizeObserver(medir)
  vigiaDoTamanho.observe(caixa)
  document.addEventListener('visibilitychange', () => (document.hidden ? descansar() : agendar()), { signal })
  calmo.addEventListener('change', agendar, { signal })
  canvas.addEventListener('webglcontextlost', aoDesistir, { signal })

  medir()
  cena
    .preparar()
    .then(() => {
      if (signal.aborted) return
      pronta = true
      pintar()
      aoAparecer()
      agendar()
    })
    .catch(aoDesistir)

  return {
    acender(valor) {
      acesa = valor
      agendar()
    },
    parar(valor) {
      parada = valor
      agendar()
    },
    desmontar() {
      fim.abort()
      descansar()
      vigiaDaTela.disconnect()
      vigiaDoTamanho.disconnect()
      cena.desmontar()
      canvas.remove()
    },
  }
}
