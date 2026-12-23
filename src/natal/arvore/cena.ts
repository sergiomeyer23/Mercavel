import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  ConeGeometry,
  CustomBlending,
  CylinderGeometry,
  Curve,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  LinearSRGBColorSpace,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OneFactor,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { sorteio } from '../sorteio'
import { COR_DA_LUZ, distribuirLuzes } from './luzes'
import type { LuzesDaArvore } from './luzes'

// A árvore de Natal em 3D. Este arquivo só monta e desenha a cena: quem cuida do tempo, do arraste e de
// quando parar é o palco.ts. Todo movimento sai de `fase` (voltas completas) com frequências inteiras, então
// uma volta emenda na outra sem salto.

/** altura da copa (sem a estrela), raio da base e onde a copa começa */
const TOPO = 4.2
const PE = 0.86
const RAIO = 1.78
const ALTURA_DA_ESTRELA = 4.72
const VOLTAS_DO_FIO = 7
const VOLTA = Math.PI * 2
const HALO = { mercado: '#00C27F', posto: '#FF7A00', farmacia: '#FF2F4E' } as const

/** raio da copa em cada altura */
const raioEm = (y: number) => {
  const t = Math.min(1, Math.max(0, (TOPO - y) / (TOPO - PE)))
  return 0.05 + (RAIO - 0.05) * Math.pow(t, 0.92)
}

export interface EstadoDaArvore {
  /** voltas completas desde o começo: move o piscar e a neve */
  fase: number
  /** ângulo da árvore, em radianos */
  giro: number
  /** até onde a árvore está acesa: 0 = pé, 1 = ponta da copa */
  frente: number
  /** brilho da estrela, de 0 a 1 (passa um pouco de 1 no clarão) */
  estrela: number
}

export interface CenaDaArvore {
  desenhar(estado: EstadoDaArvore): void
  medir(largura: number, altura: number, densidade: number): void
  /** fração dos galhos desenhados, para aparelho lento */
  galhos(fracao: number): void
  preparar(): Promise<unknown>
  triangulos(): number
  desmontar(): void
}

export interface OpcoesDaCena {
  canvas: HTMLCanvasElement
  luzes: LuzesDaArvore
  /** o símbolo da marca que vai na estrela */
  simbolo: { viewBox: string; d: string }
  /** aceita desenhar sem placa de vídeo (lento; só para teste) */
  semPlaca?: boolean
}

// ---------------------------------------------------------------------------
// Peças
// ---------------------------------------------------------------------------

/** Um galho de pinheiro com o talo em +X e comprimento 1: talo, raminhos dos dois lados e agulhas. */
function galho() {
  const rnd = sorteio(41)
  const pos: number[] = []
  const nor: number[] = []
  const cor: number[] = []
  const escuro = new Color('#0a2f1f')
  const claro = new Color('#3f9a63')
  const talo = new Color('#3a2616')
  const c = new Color()
  // o galho cai com o peso e levanta de leve na ponta
  const curva = (x: number) => -0.2 * x * x + 0.13 * Math.pow(x, 5)

  const agulha = (o: Vector3, dir: Vector3, comp: number, larg: number, luz: number) => {
    const lado = new Vector3(-dir.z, (rnd() - 0.5) * 0.7, dir.x).normalize().multiplyScalar(larg)
    const ponta = o.clone().addScaledVector(dir, comp)
    const n = new Vector3(dir.x * 0.35, 0.8, dir.z * 0.35).addScaledVector(dir, 0.35).normalize()
    for (const [p, l] of [
      [o.clone().add(lado), luz * 0.72],
      [o.clone().sub(lado), luz * 0.72],
      [ponta, luz * 1.18],
    ] as const) {
      pos.push(p.x, p.y, p.z)
      nor.push(n.x, n.y, n.z)
      c.copy(escuro).lerp(claro, Math.min(1, l))
      cor.push(c.r, c.g, c.b)
    }
  }

  // talo: duas tiras cruzadas bastam, quase some entre as agulhas
  for (const [ly, lz] of [
    [0.012, 0],
    [0, 0.012],
  ] as const) {
    pos.push(0, ly, lz, 0, -ly, -lz, 0.9, curva(0.9), 0)
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0)
    for (let i = 0; i < 3; i++) cor.push(talo.r, talo.g, talo.b)
  }

  const raminho = (de: Vector3, dir: Vector3, comp: number, passos: number) => {
    for (let i = 0; i < passos; i++) {
      const t = (i + 0.4) / passos
      const o = de.clone().addScaledVector(dir, comp * t)
      o.y = curva(o.x) - Math.abs(o.z) * 0.1
      const luz = 0.12 + 0.88 * Math.pow(Math.min(1, o.x + Math.abs(o.z) * 0.5), 1.35)
      for (const lado of [-1, 1]) {
        const abre = 0.75 + rnd() * 0.35
        const d = new Vector3(
          dir.x * Math.cos(abre) - lado * dir.z * Math.sin(abre),
          (rnd() - 0.45) * 1.25,
          dir.z * Math.cos(abre) + lado * dir.x * Math.sin(abre),
        ).normalize()
        agulha(o, d, 0.085 + rnd() * 0.05, 0.0105, luz * (0.8 + rnd() * 0.4))
      }
    }
    const fim = de.clone().addScaledVector(dir, comp)
    fim.y = curva(fim.x) - Math.abs(fim.z) * 0.1
    agulha(fim, dir, 0.11, 0.012, 1)
  }

  raminho(new Vector3(0.12, 0, 0), new Vector3(1, 0, 0), 0.86, 26)
  for (let i = 0; i < 12; i++) {
    const s = 0.16 + 0.066 * i
    const lado = i % 2 ? 1 : -1
    const a = 0.82 - 0.2 * s
    const comp = 0.36 * Math.pow(1 - s, 0.55) + 0.04
    raminho(
      new Vector3(s, 0, 0),
      new Vector3(Math.cos(a), 0, lado * Math.sin(a)),
      comp,
      Math.max(3, Math.round(comp * 30)),
    )
  }

  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(cor), 3))
  return g
}

/** espiral do fio de luz: t vai de 0 (ponta) a 1 (pé) */
class Espiral extends Curve<Vector3> {
  constructor(
    private folga: number,
    private desce = 0,
  ) {
    super()
  }
  getPoint(t: number, alvo = new Vector3()) {
    const y = TOPO - 0.14 - (TOPO - PE - 0.32) * t
    const a = VOLTAS_DO_FIO * VOLTA * Math.pow(t, 0.78)
    const r = raioEm(y) * 0.92 + this.folga
    // o fio faz uma barriga entre um galho e outro
    return alvo.set(Math.cos(a) * r, y - this.desce - 0.035 * Math.sin(a * 6) * t, Math.sin(a) * r)
  }
}

/** o que cada lâmpada precisa saber para acender e piscar sozinha, dentro da placa de vídeo */
interface Lampada {
  p: Vector3
  cor: string
  /** a cor do clarão em volta: mais fechada, porque a soma de luz puxa para o branco */
  halo: string
  tamanho: number
  ritmo: number
  atraso: number
  /** quanto o brilho cai quando pisca */
  queda: number
}

const PISCAR = /* glsl */ `
  uniform float uFase;
  uniform float uFrente;
  float brilhoDaLampada(float altura, vec4 pisca) {
    float acesa = smoothstep(altura, altura + 0.05, uFrente);
    // clarão curto no instante em que a linha de luz passa
    float clarao = acesa * (1.0 - smoothstep(altura + 0.05, altura + 0.2, uFrente)) * 0.9;
    float onda = 0.5 + 0.5 * sin(6.2831853 * (pisca.x * uFase + pisca.y));
    return acesa * (1.0 - pisca.z * onda * onda) + clarao;
  }
`

const alturaRelativa = (y: number) => (y - PE) / (TOPO - PE)
/** cor crua, sem conversão: estes desenhos escrevem direto o que vai para a tela */
const crua = (hex: string) => new Color().setStyle(hex, LinearSRGBColorSpace)

function atributosDasLampadas(lampadas: Lampada[], qual: 'cor' | 'halo') {
  const n = lampadas.length
  const centro = new Float32Array(n * 3)
  const cor = new Float32Array(n * 3)
  const pisca = new Float32Array(n * 4)
  const tamanho = new Float32Array(n * 2)
  lampadas.forEach((l, i) => {
    l.p.toArray(centro, i * 3)
    crua(l[qual]).toArray(cor, i * 3)
    pisca.set([l.ritmo, l.atraso, l.queda, 0], i * 4)
    tamanho.set([l.tamanho, alturaRelativa(l.p.y)], i * 2)
  })
  return { centro, cor, pisca, tamanho }
}

/** soma luz sem escurecer o que está atrás da tela transparente */
const SOMA = {
  blending: CustomBlending,
  blendSrc: OneFactor,
  blendDst: OneFactor,
  blendSrcAlpha: OneFactor,
  blendDstAlpha: OneFactor,
  transparent: true,
  depthWrite: false,
} as const

type Uniformes = Record<string, { value: number }>

function corposDasLampadas(lampadas: Lampada[], uniforms: Uniformes, gomos: number) {
  const esfera = new SphereGeometry(1, gomos, Math.ceil(gomos * 0.7))
  const g = new InstancedBufferGeometry()
  g.index = esfera.index
  g.setAttribute('position', esfera.getAttribute('position'))
  g.setAttribute('normal', esfera.getAttribute('normal'))
  const a = atributosDasLampadas(lampadas, 'cor')
  g.setAttribute('centro', new InstancedBufferAttribute(a.centro, 3))
  g.setAttribute('cor', new InstancedBufferAttribute(a.cor, 3))
  g.setAttribute('pisca', new InstancedBufferAttribute(a.pisca, 4))
  g.setAttribute('tamanho', new InstancedBufferAttribute(a.tamanho, 2))
  g.instanceCount = lampadas.length
  const m = new Mesh(
    g,
    new ShaderMaterial({
      uniforms,
      vertexShader: /* glsl */ `
        ${PISCAR}
        attribute vec3 centro; attribute vec3 cor; attribute vec4 pisca; attribute vec2 tamanho;
        varying vec3 vCor; varying float vBrilho; varying vec3 vN;
        void main() {
          vCor = cor;
          vBrilho = brilhoDaLampada(tamanho.y, pisca);
          vN = normalize(normalMatrix * normal);
          vec3 p = centro + position * vec3(1.0, 1.28, 1.0) * tamanho.x;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCor; varying float vBrilho; varying vec3 vN;
        void main() {
          vec3 n = normalize(vN);
          float frente = max(n.z, 0.0);
          // apagada: vidro colorido escuro com um reflexo; acesa: miolo quase branco
          vec3 apagada = vCor * (0.16 + 0.2 * frente) + vec3(0.5) * pow(max(dot(n, normalize(vec3(-0.4, 0.6, 0.7))), 0.0), 24.0);
          vec3 acesa = mix(vCor * 0.92, vec3(1.0, 0.98, 0.92), pow(frente, 5.0) * 0.6);
          gl_FragColor = vec4(mix(apagada, acesa, clamp(vBrilho, 0.0, 1.0)), 1.0);
        }`,
    }),
  )
  m.frustumCulled = false
  return m
}

function halosDasLampadas(lampadas: Lampada[], uniforms: Uniformes, vezes: number, forca: number) {
  const g = new BufferGeometry()
  const a = atributosDasLampadas(lampadas, 'halo')
  g.setAttribute('position', new BufferAttribute(a.centro, 3))
  g.setAttribute('cor', new BufferAttribute(a.cor, 3))
  g.setAttribute('pisca', new BufferAttribute(a.pisca, 4))
  g.setAttribute('tamanho', new BufferAttribute(a.tamanho, 2))
  const p = new Points(
    g,
    new ShaderMaterial({
      ...SOMA,
      uniforms,
      vertexShader: /* glsl */ `
        ${PISCAR}
        uniform float uEscala;
        attribute vec3 cor; attribute vec4 pisca; attribute vec2 tamanho;
        varying vec3 vCor;
        void main() {
          float b = brilhoDaLampada(tamanho.y, pisca);
          vCor = cor * b * ${forca.toFixed(3)};
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          // um passo na direção de quem olha: a agulha colada na lâmpada não recorta o brilho
          mv.z += 0.16;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = tamanho.x * ${vezes.toFixed(2)} * uEscala / -mv.z * (0.85 + 0.15 * b);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCor;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          float f = pow(max(1.0 - d, 0.0), 2.4) + 0.12 * exp(-d * d * 26.0);
          // o miolo fica por conta da lâmpada: aqui é só o clarão em volta
          vec3 c = vCor * f * smoothstep(1.0, 0.8, d) * mix(0.3, 1.0, smoothstep(0.05, 0.3, d));
          gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)) * 0.55);
        }`,
    }),
  )
  p.frustumCulled = false
  p.renderOrder = 3
  return p
}

/** estrela de oito pontas dobrada como metal, com um disco liso no meio para o símbolo */
function corpoDaEstrela() {
  const pos: number[] = []
  const pontas = 16
  const fora = (i: number) => {
    const a = (i / pontas) * VOLTA + Math.PI / 2
    const r = i % 4 === 0 ? 0.74 : i % 2 === 0 ? 0.56 : 0.29
    return new Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)
  }
  const dentro = (i: number, z: number) => {
    const a = (i / pontas) * VOLTA + Math.PI / 2
    return new Vector3(Math.cos(a) * 0.255, Math.sin(a) * 0.255, z)
  }
  for (const z of [0.1, -0.1])
    for (let i = 0; i < pontas; i++) {
      const [a, b, c, d] = [fora(i), fora(i + 1), dentro(i, z), dentro(i + 1, z)]
      const tris = z > 0 ? [a, b, c, b, d, c] : [b, a, c, d, b, c]
      const miolo = z > 0 ? [c, d, new Vector3(0, 0, z)] : [d, c, new Vector3(0, 0, z)]
      for (const v of [...tris, ...miolo]) pos.push(v.x, v.y, v.z)
    }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.computeVertexNormals()
  return g
}

function selo(simbolo: { viewBox: string; d: string }) {
  const lado = 384
  const tela = document.createElement('canvas')
  tela.width = tela.height = lado
  const x = tela.getContext('2d')!
  const [vx, vy, vw] = simbolo.viewBox.split(' ').map(Number) as [number, number, number]
  const brilho = x.createRadialGradient(lado * 0.42, lado * 0.36, 0, lado / 2, lado / 2, lado / 2)
  brilho.addColorStop(0, '#fff0bd')
  brilho.addColorStop(1, '#ffcf5e')
  x.fillStyle = brilho
  x.beginPath()
  x.arc(lado / 2, lado / 2, lado / 2, 0, VOLTA)
  x.fill()
  const e = (lado * 0.74) / vw
  x.translate(lado / 2 - (vw / 2) * e, lado * 0.47 - (vw / 2) * e)
  x.scale(e, e)
  x.translate(-vx, -vy)
  x.fillStyle = '#0b3b2c'
  x.fill(new Path2D(simbolo.d), 'evenodd')
  const t = new CanvasTexture(tela)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

// ---------------------------------------------------------------------------
// Cena
// ---------------------------------------------------------------------------

/** WebGL sem placa de vídeo existe, mas trava a página */
function soNoProcessador(gl: WebGL2RenderingContext) {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const nome = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  return /swiftshader|llvmpipe|software|basic render/i.test(nome)
}

export function montarCena({ canvas, luzes, simbolo, semPlaca = false }: OpcoesDaCena): CenaDaArvore {
  // sem WebGL, ou com ele rodando só no processador, lança erro: quem chamou fica com a árvore parada
  const contexto = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!contexto) throw new Error('sem WebGL')
  if (!semPlaca && soNoProcessador(contexto)) throw new Error('sem placa de vídeo')
  const renderer = new WebGLRenderer({ canvas, context: contexto, alpha: true })
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15

  const scene = new Scene()
  const camera = new PerspectiveCamera(24, 0.8, 1, 60)
  camera.position.set(0, 4.3, 17.2)
  camera.lookAt(0, 2.42, 0)
  const arvore = new Group()
  scene.add(arvore)
  const rnd = sorteio(2026)
  const uniforms: Uniformes = { uFase: { value: 0 }, uFrente: { value: 0 }, uEscala: { value: 1 } }

  // ---- lâmpadas: 45 grandes (uma por lugar) e as miúdas, todas presas no mesmo fio
  const tipos = distribuirLuzes(luzes)
  const caminho = new Espiral(0.03, 0.05)
  caminho.arcLengthDivisions = 1200
  const grandes: Lampada[] = tipos.map((tipo, i) => ({
    p: caminho.getPointAt((i + 0.6) / tipos.length),
    cor: COR_DA_LUZ[tipo],
    halo: HALO[tipo],
    tamanho: 0.058,
    ritmo: 5 + Math.floor(rnd() * 6),
    atraso: rnd(),
    queda: 0.42,
  }))
  const miudas: Lampada[] = Array.from({ length: 230 }, (_, i) => {
    const p = caminho.getPointAt((i + 0.3) / 230)
    return {
      p: p.add(new Vector3((rnd() - 0.5) * 0.07, (rnd() - 0.5) * 0.09, (rnd() - 0.5) * 0.07)),
      cor: '#FFDFA0',
      halo: '#FF9A2E',
      tamanho: 0.016,
      ritmo: 8 + Math.floor(rnd() * 13),
      atraso: rnd(),
      queda: 0.85,
    }
  })

  // ---- galhos em andares, do pé à ponta
  const formaDoGalho = galho()
  const peca = new Object3D()
  const matrizes: { m: Float32Array; cor: Color; base: Vector3; ponta: Vector3 }[] = []
  const porGalho = (y: number, a: number, comp: number, sobe: number, tom: number, largura = 1) => {
    peca.position.set(Math.cos(a) * 0.04, y, Math.sin(a) * 0.04)
    peca.rotation.set((rnd() - 0.5) * 0.5, -a, sobe, 'YZX')
    const grosso = Math.min(1.25, 0.34 + comp * 0.62) * largura
    peca.scale.set(comp, grosso, grosso)
    peca.updateMatrix()
    const ponta = new Vector3(0.92, -0.05, 0).applyMatrix4(peca.matrix)
    const base = new Vector3(0.4, 0, 0).applyMatrix4(peca.matrix)
    matrizes.push({
      m: new Float32Array(peca.matrix.elements),
      cor: new Color(tom, tom * (0.96 + rnd() * 0.1), tom * (0.9 + rnd() * 0.18)),
      base,
      ponta,
    })
  }
  const andares = 16
  for (let k = 0; k < andares; k++) {
    const t = k / (andares - 1)
    // os andares ficam mais juntos perto da ponta
    const y = PE + 0.16 + (TOPO - PE - 0.42) * (1 - Math.pow(1 - t, 1.12))
    const r = raioEm(y - 0.1)
    const sobe = -0.34 + 0.85 * Math.pow(t, 4.5) + 0.2 * Math.pow(1 - t, 12)
    const n = Math.round(9 + 15 * (r / RAIO))
    for (let i = 0; i < n; i++) {
      const a = ((i + rnd() * 0.5) / n + k * 0.381966) * VOLTA
      porGalho(
        y + (rnd() - 0.5) * 0.14,
        a,
        r * (0.93 + rnd() * 0.18),
        sobe + (rnd() - 0.5) * 0.2,
        0.92 + rnd() * 0.24,
      )
    }
    // galhos de dentro, mais curtos e escuros: tapam os vãos e fazem a sombra entre os andares
    const m = Math.round(n * 0.85)
    for (let i = 0; i < m; i++) {
      const a = ((i + rnd()) / m + k * 0.21) * VOLTA
      const comp = r * (0.8 + rnd() * 0.1)
      porGalho(y + 0.1, a, comp, sobe - (k < 2 ? 0 : 0.3), 0.55 + rnd() * 0.2, 1.35)
    }
  }
  for (let i = 0; i < 9; i++)
    porGalho(TOPO - 0.32, (i / 9) * VOLTA, 0.34 + (i % 3 ? 0 : 0.1), i % 3 ? 0.9 + rnd() * 0.25 : 1.4, 1, 0.8)

  // embaralha: ao desenhar só uma parte, os galhos somem por igual, e não um andar inteiro
  for (let i = matrizes.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[matrizes[i], matrizes[j]] = [matrizes[j]!, matrizes[i]!]
  }

  // a luz que cada galho recebe das lâmpadas vizinhas, calculada uma vez na ponta e no meio
  const corDaLuz = new Map(
    [...Object.values(HALO), '#FF9A2E'].map((h) => [h as string, new Color(h)] as const),
  )
  const recebe = (p: Vector3) => {
    const soma = new Color(0, 0, 0)
    const junta = (l: Lampada, alcance: number, forca: number) => {
      const d2 = l.p.distanceToSquared(p)
      if (d2 > alcance * alcance * 9) return
      const c = corDaLuz.get(l.halo)!
      const f = forca / (1 + (d2 / (alcance * alcance)) * 4)
      soma.r += c.r * f
      soma.g += c.g * f
      soma.b += c.b * f
    }
    for (const l of grandes) junta(l, 0.3, 1.5)
    for (const l of miudas) junta(l, 0.16, 0.42)
    return soma
  }
  const total = matrizes.length
  const luzMeio = new Float32Array(total * 3)
  const luzPonta = new Float32Array(total * 3)
  const alturas = new Float32Array(total * 2)
  const folhagem = new InstancedMesh(
    formaDoGalho,
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, side: DoubleSide }),
    total,
  )
  matrizes.forEach((g, i) => {
    folhagem.instanceMatrix.array.set(g.m, i * 16)
    folhagem.setColorAt(i, g.cor)
    recebe(g.base).toArray(luzMeio, i * 3)
    recebe(g.ponta).toArray(luzPonta, i * 3)
    alturas.set([alturaRelativa(g.ponta.y), rnd()], i * 2)
  })
  formaDoGalho.setAttribute('luzMeio', new InstancedBufferAttribute(luzMeio, 3))
  formaDoGalho.setAttribute('luzPonta', new InstancedBufferAttribute(luzPonta, 3))
  formaDoGalho.setAttribute('alturaDoGalho', new InstancedBufferAttribute(alturas, 2))
  folhagem.material.onBeforeCompile = (s) => {
    s.uniforms.uFase = uniforms.uFase!
    s.uniforms.uFrente = uniforms.uFrente!
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uFase; uniform float uFrente;
        attribute vec3 luzMeio; attribute vec3 luzPonta; attribute vec2 alturaDoGalho;
        varying vec3 vLuz;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float acesa = smoothstep(alturaDoGalho.x - 0.02, alturaDoGalho.x + 0.08, uFrente);
        float respira = 0.88 + 0.12 * sin(6.2831853 * (7.0 * uFase + alturaDoGalho.y));
        vLuz = mix(luzMeio * 0.25, luzPonta, smoothstep(0.25, 1.0, position.x)) * acesa * respira;`,
      )
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLuz;')
      // agulha não tem frente nem verso: as duas faces recebem a mesma luz
      .replace(
        '#include <normal_fragment_begin>',
        'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLuz * (diffuseColor.rgb * 1.5 + 0.012);',
      )
  }
  folhagem.frustumCulled = false
  arvore.add(folhagem)

  // miolo escuro: não deixa ver o fundo por entre os galhos
  const miolo = new Mesh(
    new ConeGeometry(RAIO * 0.5, TOPO - PE - 0.8, 20, 1, true),
    new MeshBasicMaterial({ color: '#0a2417' }),
  )
  miolo.position.y = (TOPO + PE) / 2 - 0.3
  arvore.add(miolo)

  // ---- fio
  const fio = new Mesh(
    new TubeGeometry(new Espiral(0.03), 1100, 0.0075, 4),
    new MeshStandardMaterial({ color: '#c79a4a', roughness: 0.45, metalness: 0.6, emissive: '#5c3b0c' }),
  )
  arvore.add(fio)
  arvore.add(corposDasLampadas(grandes, uniforms, 14), corposDasLampadas(miudas, uniforms, 6))
  arvore.add(halosDasLampadas(grandes, uniforms, 13, 0.62), halosDasLampadas(miudas, uniforms, 17, 0.42))

  // ---- bolas de vidro entre as voltas do fio (sem luz própria: não se confundem com os lugares)
  const sala = new Scene()
  const painel = (cor: string, forca: number, x: number, y: number, z: number, l: number, a: number) => {
    const p = new Mesh(
      new PlaneGeometry(l, a),
      new MeshBasicMaterial({ color: new Color(cor).multiplyScalar(forca), side: DoubleSide }),
    )
    p.position.set(x, y, z)
    p.lookAt(0, 0, 0)
    sala.add(p)
  }
  sala.background = new Color('#0a0f16')
  painel('#ffd9a0', 9, -4, 4, 4, 2.6, 2.6)
  painel('#86b4ff', 4, 5, 2, -3, 3, 4)
  painel('#ffb35c', 3, 2, -3, 4, 5, 1.6)
  painel('#ffffff', 12, 3, 5, 3, 0.8, 0.8)
  const pmrem = new PMREMGenerator(renderer)
  const ambiente = pmrem.fromScene(sala, 0.03)
  pmrem.dispose()

  const bolas: Vector3[] = []
  for (let i = 0; i < 28; i++) {
    let melhor = new Vector3()
    let folga = -1
    for (let k = 0; k < 40; k++) {
      const y = PE + 0.12 + (TOPO - PE - 0.75) * (1 - Math.sqrt(rnd()))
      const a = rnd() * VOLTA
      const r = raioEm(y) * 0.9
      const p = new Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
      const d = Math.min(
        ...bolas.map((b) => b.distanceTo(p)),
        ...grandes.map((g) => g.p.distanceTo(p) * 1.7),
        2,
      )
      if (d > folga) [melhor, folga] = [p, d]
    }
    bolas.push(melhor)
  }
  const vidro = new InstancedMesh(
    new SphereGeometry(1, 22, 16),
    new MeshStandardMaterial({
      roughness: 0.16,
      metalness: 0.85,
      envMap: ambiente.texture,
      envMapIntensity: 1.5,
    }),
    bolas.length,
  )
  const engate = new InstancedMesh(
    new CylinderGeometry(0.024, 0.024, 0.035, 8),
    new MeshStandardMaterial({ color: '#d8b36a', roughness: 0.3, metalness: 1, envMap: ambiente.texture }),
    bolas.length,
  )
  bolas.forEach((p, i) => {
    const r = 0.078 + rnd() * 0.034
    peca.rotation.set(0, 0, 0)
    peca.scale.setScalar(r)
    peca.position.copy(p)
    peca.updateMatrix()
    vidro.setMatrixAt(i, peca.matrix)
    vidro.setColorAt(i, new Color(['#c2142b', '#e9dcc6', '#a80f26'][i % 3]))
    peca.scale.setScalar(1)
    peca.position.y += r + 0.01
    peca.updateMatrix()
    engate.setMatrixAt(i, peca.matrix)
  })
  arvore.add(vidro, engate)

  // ---- pé: tronco, vaso e presentes nas cores das três áreas
  const tronco = new Mesh(
    new CylinderGeometry(0.13, 0.17, 0.75, 14),
    new MeshStandardMaterial({ color: '#4a2f1b', roughness: 0.9 }),
  )
  tronco.position.y = 0.4
  const vaso = new Mesh(
    new CylinderGeometry(0.42, 0.33, 0.34, 28),
    new MeshStandardMaterial({ color: '#7c1420', roughness: 0.5, metalness: 0.1, envMap: ambiente.texture }),
  )
  vaso.position.y = 0.17
  const aro = new Mesh(
    new TorusGeometry(0.42, 0.028, 8, 36),
    new MeshStandardMaterial({ color: '#e0b25a', roughness: 0.28, metalness: 0.9, envMap: ambiente.texture }),
  )
  aro.rotation.x = Math.PI / 2
  aro.position.y = 0.33
  arvore.add(tronco, vaso, aro)

  const presentes = [
    { a: 0.5, r: 1.12, l: 0.5, h: 0.34, f: 0.42, cor: '#0f9d75', fita: '#ffd36b' },
    { a: 1.45, r: 1.2, l: 0.4, h: 0.4, f: 0.4, cor: '#e9a520', fita: '#0b5b43' },
    { a: 2.5, r: 1.1, l: 0.56, h: 0.24, f: 0.4, cor: '#e8606b', fita: '#fff3df' },
    { a: 3.55, r: 1.16, l: 0.42, h: 0.42, f: 0.42, cor: '#a3182a', fita: '#ffd36b' },
    { a: 4.6, r: 1.12, l: 0.54, h: 0.28, f: 0.42, cor: '#0f9d75', fita: '#fff3df' },
    { a: 5.6, r: 1.18, l: 0.4, h: 0.36, f: 0.36, cor: '#e9a520', fita: '#a3182a' },
  ]
  const caixas = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshStandardMaterial({ roughness: 0.55, envMap: ambiente.texture, envMapIntensity: 0.6 }),
    presentes.length * 4,
  )
  const lacos = new InstancedMesh(
    new TorusGeometry(0.062, 0.02, 7, 18),
    new MeshStandardMaterial({ roughness: 0.4, envMap: ambiente.texture, envMapIntensity: 0.8 }),
    presentes.length * 2,
  )
  presentes.forEach((p, i) => {
    const grupo = new Object3D()
    grupo.position.set(Math.cos(p.a) * p.r, 0, Math.sin(p.a) * p.r)
    grupo.rotation.y = -p.a + 0.5 * Math.sin(i * 2.3)
    grupo.updateMatrix()
    const partes: [number, number, number, number, string][] = [
      [p.l, p.h, p.f, p.h / 2, p.cor],
      [p.l + 0.035, 0.075, p.f + 0.035, p.h - 0.02, p.cor],
      [0.075, p.h + 0.028, p.f + 0.045, p.h / 2 + 0.008, p.fita],
      [p.l + 0.045, p.h + 0.028, 0.075, p.h / 2 + 0.008, p.fita],
    ]
    partes.forEach(([l, h, f, y, cor], k) => {
      peca.rotation.set(0, 0, 0)
      peca.position.set(0, y, 0)
      peca.scale.set(l, h, f)
      peca.updateMatrix()
      caixas.setMatrixAt(i * 4 + k, peca.matrix.premultiply(grupo.matrix))
      caixas.setColorAt(i * 4 + k, new Color(cor))
    })
    for (const lado of [0, 1]) {
      peca.position.set(lado ? 0.07 : -0.07, p.h + 0.07, 0)
      peca.rotation.set(0.35, 0, lado ? -0.5 : 0.5)
      peca.scale.set(1.25, 0.85, 1)
      peca.updateMatrix()
      lacos.setMatrixAt(i * 2 + lado, peca.matrix.premultiply(grupo.matrix))
      lacos.setColorAt(i * 2 + lado, new Color(p.fita))
    }
  })
  caixas.frustumCulled = lacos.frustumCulled = false
  arvore.add(caixas, lacos)

  // ---- chão: sombra de contato e o clarão quente das luzes
  const chao = (raio: number, y: number, soma: boolean, cor: string, curva: string, uniform: string) => {
    const m = new Mesh(
      new CircleGeometry(raio, 48),
      new ShaderMaterial({
        uniforms: { ...uniforms, uForca: { value: 1 } },
        transparent: true,
        depthWrite: false,
        ...(soma ? SOMA : {}),
        vertexShader:
          'varying vec2 vP; void main(){ vP = position.xy / ' +
          raio.toFixed(2) +
          '; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform float uFrente; varying vec2 vP;
          void main(){ float d = length(vP); float f = ${curva}; ${uniform}
          vec3 c = vec3(${crua(cor)
            .toArray()
            .map((v) => v.toFixed(3))
            .join()});
          gl_FragColor = ${soma ? 'vec4(c * f, f * 0.5)' : 'vec4(c, f)'}; }`,
      }),
    )
    m.rotation.x = -Math.PI / 2
    m.position.y = y
    scene.add(m)
    return m
  }
  chao(2.1, 0, false, '#04100c', '0.82 * smoothstep(1.0, 0.35, d)', '').renderOrder = -2
  chao(
    2.75,
    0.004,
    true,
    '#FFB547',
    '0.5 * pow(max(1.0 - d, 0.0), 1.4)',
    'f *= smoothstep(0.0, 0.5, uFrente);',
  ).renderOrder = -1

  // ---- estrela
  const estrela = new Group()
  estrela.position.y = ALTURA_DA_ESTRELA
  const ouro = new MeshStandardMaterial({
    color: '#ffb52e',
    roughness: 0.24,
    metalness: 0.9,
    envMap: ambiente.texture,
    envMapIntensity: 1.1,
    emissive: '#ff8a00',
  })
  const texturaDoSelo = selo(simbolo)
  const papel = new MeshBasicMaterial({ map: texturaDoSelo, toneMapped: false, transparent: true })
  const forma = new CircleGeometry(0.25, 40)
  const frente = new Mesh(forma, papel)
  frente.position.z = 0.106
  const verso = new Mesh(forma, papel)
  verso.position.z = -0.106
  verso.rotation.y = Math.PI
  estrela.add(new Mesh(corpoDaEstrela(), ouro), frente, verso)
  const haste = new Mesh(new CylinderGeometry(0.02, 0.03, 0.4, 8), ouro)
  haste.position.y = -0.5
  estrela.add(haste)
  scene.add(estrela)

  const brilho = new Mesh(
    // termina antes da borda de cima do canvas, senão o raio aparece cortado
    new PlaneGeometry(2.66, 2.66),
    new ShaderMaterial({
      ...SOMA,
      uniforms: { uBrilho: { value: 1 }, uFase: uniforms.uFase! },
      vertexShader:
        'varying vec2 vP; void main(){ vP = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `
        uniform float uBrilho; uniform float uFase; varying vec2 vP;
        void main() {
          float d = length(vP);
          float a = atan(vP.y, vP.x);
          float raios = pow(abs(cos(a * 4.0)), 22.0) * 0.34 + pow(abs(cos(a * 2.0)), 60.0) * 0.4;
          float vai = 0.9 + 0.1 * sin(6.2831853 * 6.0 * uFase);
          float f = 0.62 * pow(max(1.0 - d, 0.0), 2.0) + raios * pow(max(1.0 - d, 0.0), 1.7) * vai;
          vec3 c = mix(vec3(1.0, 0.66, 0.2), vec3(1.0, 0.86, 0.55), f) * f * uBrilho;
          gl_FragColor = vec4(c, max(c.r, c.b) * 0.5);
        }`,
    }),
  )
  brilho.position.set(0, ALTURA_DA_ESTRELA, -0.16)
  brilho.renderOrder = 2
  scene.add(brilho)

  // ---- neve fina, na frente e atrás
  const flocos = 110
  const lugar = new Float32Array(flocos * 3)
  const jeito = new Float32Array(flocos * 4)
  for (let i = 0; i < flocos; i++) {
    lugar.set([(rnd() - 0.5) * 5.2, rnd(), (rnd() - 0.5) * 5], i * 3)
    jeito.set([1 + Math.floor(rnd() * 2), rnd(), 1 + Math.floor(rnd() * 3), 0.018 + rnd() * 0.028], i * 4)
  }
  const formaDaNeve = new BufferGeometry()
  formaDaNeve.setAttribute('position', new BufferAttribute(lugar, 3))
  formaDaNeve.setAttribute('jeito', new BufferAttribute(jeito, 4))
  const neve = new Points(
    formaDaNeve,
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms,
      vertexShader: /* glsl */ `
        uniform float uFase; uniform float uEscala; attribute vec4 jeito; varying float vA;
        void main() {
          float queda = fract(position.y - jeito.x * uFase);
          vec3 p = vec3(position.x + 0.16 * sin(6.2831853 * (jeito.z * uFase + jeito.y)), queda * 5.4, position.z);
          // nasce e some aos poucos, em cima, embaixo e nas beiradas
          vA = smoothstep(0.0, 0.14, queda) * smoothstep(1.0, 0.86, queda) * smoothstep(2.6, 1.9, abs(p.x));
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = jeito.w * uEscala / -mv.z * 2.0;
        }`,
      fragmentShader: /* glsl */ `
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          gl_FragColor = vec4(0.86, 0.93, 1.0, vA * 0.5 * smoothstep(1.0, 0.1, d));
        }`,
    }),
  )
  neve.frustumCulled = false
  neve.renderOrder = 4
  scene.add(neve)

  // ---- luzes que dão o volume: lua fria por trás, calor da rua pela frente
  scene.add(new HemisphereLight('#a3bfe6', '#2c1a08', 0.8))
  const chave = new DirectionalLight('#ffe2b8', 2.7)
  chave.position.set(-4, 5.5, 5)
  const contra = new DirectionalLight('#7fb0ff', 1.7)
  contra.position.set(4.5, 4, -4)
  const calor = new PointLight('#ffb24d', 0, 9, 1.6)
  calor.position.set(0.6, 0.9, 3)
  const daEstrela = new PointLight('#ffcf73', 0, 3.2, 1.8)
  daEstrela.position.set(0, ALTURA_DA_ESTRELA - 0.25, 0.7)
  scene.add(chave, contra, calor, daEstrela)

  return {
    desenhar({ fase, giro, frente: ate, estrela: e }) {
      // só a parte fracionária: número pequeno não perde precisão no celular
      uniforms.uFase!.value = fase - Math.floor(fase)
      uniforms.uFrente!.value = ate
      arvore.rotation.y = giro
      // a estrela acompanha o giro só de leve, para o símbolo nunca sumir de perfil
      estrela.rotation.y = 0.5 * Math.sin(giro)
      const pulso = 0.94 + 0.06 * Math.sin(VOLTA * 6 * fase)
      ouro.emissiveIntensity = 0.42 * e * pulso
      ouro.envMapIntensity = 0.45 + 0.65 * Math.min(1, e)
      papel.color.setScalar(0.3 + 0.7 * Math.min(1, e))
      ;(brilho.material as ShaderMaterial).uniforms.uBrilho!.value = e * pulso
      daEstrela.intensity = 9 * e
      calor.intensity = 7 * Math.min(1, ate)
      fio.material.emissiveIntensity = Math.min(1, ate)
      renderer.render(scene, camera)
    },
    medir(largura, altura, densidade) {
      renderer.setPixelRatio(densidade)
      renderer.setSize(largura, altura, false)
      camera.aspect = largura / altura
      camera.updateProjectionMatrix()
      // tamanho em pixels de uma unidade a um metro da câmera
      uniforms.uEscala!.value = (altura * densidade) / (2 * Math.tan((camera.fov * Math.PI) / 360))
    },
    galhos(fracao) {
      folhagem.count = Math.round(total * fracao)
    },
    preparar: () => renderer.compileAsync(scene, camera),
    triangulos: () => renderer.info.render.triangles,
    desmontar() {
      scene.traverse((o) => {
        const m = o as Partial<Mesh>
        m.geometry?.dispose()
        for (const mat of [m.material].flat()) mat?.dispose()
        if (o instanceof InstancedMesh) o.dispose()
      })
      sala.traverse((o) => {
        const m = o as Partial<Mesh>
        m.geometry?.dispose()
        for (const mat of [m.material].flat()) mat?.dispose()
      })
      texturaDoSelo.dispose()
      ambiente.dispose()
      renderer.dispose()
    },
  }
}
