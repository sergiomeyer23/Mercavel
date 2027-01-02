// Apoio dos testes da home no celular (home-mobile*.e2e.ts): lista semeada, fotos e medições.
import { join } from 'node:path'
import { expect } from 'playwright/test'
import type { Locator, Page } from 'playwright/test'

/** Destino das evidências: HOME_SCREENSHOTS_DIR (padrão test-results/home-mobile). */
const PASTA = process.env.HOME_SCREENSHOTS_DIR ?? join('test-results', 'home-mobile')
/** Parada da rolagem (use-lugar-livre.ts) mais folga. */
const ESPERA_DO_AVATAR_MS = 260

export const TELA_390 = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
export const TELA_360 = { viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true }

export async function semearPendentes(page: Page, nomes: string[]): Promise<void> {
  const quando = '2027-01-01T12:00:00.000Z'
  const itens = nomes.map((nome, i) => ({
    id: `semeado-${i}`,
    nome,
    quantidade: 1,
    unidade: 'un',
    setor: 'mercearia',
    pego: false,
    precoGondola: null,
    modoPreco: 'unitario',
  }))
  const lista = { id: 'lista-home', nome: 'Minha lista', criadaEm: quando, atualizadaEm: quando, itens }
  const texto = JSON.stringify({ schemaVersion: 2, dados: { listaAtivaId: lista.id, listas: [lista] } })
  // uma vez só: recarregar precisa achar o que o site gravou
  await page.addInitScript((listas) => {
    if (localStorage.getItem('teste-semeado')) return
    localStorage.setItem('teste-semeado', 'sim')
    localStorage.setItem('mercavel:listas-genericas:v2', listas)
  }, texto)
}

interface OpcoesDaHome {
  pendentes?: number
}

const PENDENTES = ['Feijão carioca 1 kg', 'Banana prata', 'Detergente']

/** Abre "/" com os dados do cenário de cenarios-home.ts. */
export async function abrirHome(
  page: Page,
  cenario = 'padrao',
  { pendentes = 3 }: OpcoesDaHome = {},
): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  // relógio do navegador na véspera da entrega: data junto ao preço não muda com o dia do teste
  await page.clock.setFixedTime(new Date('2027-01-02T12:00:00-03:00'))
  if (pendentes > 0) await semearPendentes(page, PENDENTES.slice(0, pendentes))
  await page.goto(`/?cenario=${cenario}`)
  await page.waitForLoadState('networkidle')
}

export const secaoDiferencas = (page: Page): Locator =>
  page.locator('section[aria-labelledby="diferencas-celular-titulo"]')
export const linhas = (page: Page): Locator => secaoDiferencas(page).getByRole('listitem')
export const avatarMavi = (page: Page): Locator => page.locator('button[data-avatar]')

export async function rolarAte(page: Page, alvo: Locator): Promise<void> {
  // 60px: altura do topo fixo
  await alvo.evaluate((el) =>
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 60, behavior: 'instant' }),
  )
  await page.waitForTimeout(ESPERA_DO_AVATAR_MS)
}

export async function fotografar(page: Page, nome: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(ESPERA_DO_AVATAR_MS)
  await page.screenshot({ path: join(PASTA, `${nome}.png`), animations: 'disabled', caret: 'hide' })
}

export async function conferirSemRolagemLateral(page: Page): Promise<void> {
  // viewportSize, e não innerWidth: no modo celular o innerWidth cresce junto com o que estourou
  const largura = page.viewportSize()?.width ?? 0
  const estouros = await page.locator('header, main, footer').evaluateAll(
    (raizes, limite) =>
      raizes
        .flatMap((raiz) => Array.from(raiz.querySelectorAll('*')))
        .filter((el) => el.getBoundingClientRect().right > limite + 0.5 && !el.closest('.sr-only, .truncate'))
        .map((el) => `<${el.tagName}> ${el.textContent?.trim().slice(0, 40)}`),
    largura,
  )
  expect(estouros).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(largura)
}

/** Textos da área visível que não cabem na própria caixa, fora os que truncam de propósito. */
export async function listarTextosCortados(page: Page): Promise<string[]> {
  return page.locator('header, main').evaluateAll((raizes) =>
    raizes
      .flatMap((raiz) => Array.from(raiz.querySelectorAll('h1, h2, h3, p, span, a, button, dt, dd')))
      .filter((el) => el.getClientRects().length > 0 && !el.closest('.sr-only, .truncate, .line-clamp-2'))
      .filter((el) => getComputedStyle(el).display !== 'inline' && el.scrollWidth > el.clientWidth + 1)
      .map((el) => el.textContent?.trim() ?? ''),
  )
}

/** Quanto sobra no campo de busca depois do placeholder, que o scrollWidth não mede. */
export async function medirFolgaDoPlaceholder(page: Page): Promise<number> {
  return page.getByPlaceholder('Busque um produto').evaluate((campo: HTMLInputElement) => {
    const estilo = getComputedStyle(campo)
    const pincel = document.createElement('canvas').getContext('2d')!
    pincel.font = estilo.font
    const util = campo.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight)
    return util - pincel.measureText(campo.placeholder).width
  })
}

interface LeituraDoAvatar {
  visivel: boolean
  /** Elementos cuja caixa o avatar (ou o selo dele) invade; vazio quando ele está escondido. */
  cobertos: string[]
  /** Distância até o canto, em px: positivo subiu, negativo desceu. */
  deslocamento: number
  /** Há, perto do canto, um vão em que o avatar caberia sem tocar em caixa nenhuma. */
  haVao: boolean
  /** Com um quarto do card da Mavi na tela, o avatar some de propósito (MaviEntradaHome.tsx). */
  cardNaTela: boolean
}

/** Limites de use-lugar-livre.ts, repetidos aqui: mudar lá tem de quebrar o teste. */
const LIMITES_DO_AVATAR = { subida: 112, descida: 12, folga: 2, erroDeConta: 0.05 }

/**
 * Mede a CAIXA de cada elemento (fundo e respiro incluídos), nunca só as letras: a pílula "-R$ 8,00"
 * tem 24px de altura e 15px de letra, e medir a letra já deixou passar o avatar em cima dela.
 */
export async function lerAvatar(page: Page): Promise<LeituraDoAvatar> {
  return avatarMavi(page).evaluate((avatar: HTMLElement, limites) => {
    const pintado = (el: Element): boolean => {
      const { backgroundColor, borderTopWidth } = getComputedStyle(el)
      return backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(borderTopWidth) > 0
    }
    const temTexto = (el: Element): boolean =>
      Array.from(el.childNodes).some((no) => no.nodeType === Node.TEXT_NODE && no.textContent?.trim())
    const caixas = Array.from(document.body.querySelectorAll('*'))
      .filter((el) => !avatar.contains(el) && !el.closest('.sr-only, script, style'))
      .filter(
        (el) =>
          el.matches('a, button, input, img, svg') ||
          temTexto(el) ||
          (el.childElementCount === 0 && pintado(el)),
      )
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ el, r }) => r.width > 0 && r.height > 0 && getComputedStyle(el).visibility === 'visible')

    const visivel = getComputedStyle(avatar).visibility === 'visible'
    const areas = [avatar, ...avatar.querySelectorAll('[data-testid="selo-mavi"]')].map((el) =>
      el.getBoundingClientRect(),
    )
    const cobertos = caixas
      .filter(({ r }) =>
        areas.some((a) => r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top),
      )
      .map(({ el }) => `<${el.tagName}> ${el.textContent?.trim().slice(0, 40)}`)

    const { offsetTop, offsetLeft, offsetWidth, offsetHeight } = avatar
    const naColuna = caixas
      .map(({ r }) => r)
      .filter(
        (r) =>
          r.left < offsetLeft + offsetWidth + limites.folga &&
          r.right > offsetLeft - limites.folga &&
          r.bottom > 0 &&
          r.top < window.innerHeight,
      )
    const livre = (topo: number): boolean =>
      naColuna.every(
        (r) =>
          r.top >= topo + offsetHeight + limites.folga - limites.erroDeConta ||
          r.bottom <= topo - limites.folga + limites.erroDeConta,
      )
    // encostado em cada caixa, em fração de pixel: de 1 em 1px o vão justo entre duas linhas escapava
    const haVao = [
      offsetTop,
      ...naColuna.flatMap((r) => [r.top - limites.folga - offsetHeight, r.bottom + limites.folga]),
    ]
      .filter((topo) => topo >= offsetTop - limites.subida && topo <= offsetTop + limites.descida)
      .some(livre)
    const card = document.querySelector('section[aria-labelledby="mavi-titulo"]')?.getBoundingClientRect()
    const cardVisto = card ? Math.min(card.bottom, window.innerHeight) - Math.max(card.top, 0) : 0
    return {
      visivel,
      cobertos: visivel ? cobertos : [],
      deslocamento: offsetTop - avatar.getBoundingClientRect().top,
      haVao,
      cardNaTela: !!card && cardVisto >= card.height / 4,
    }
  }, LIMITES_DO_AVATAR)
}

/** O avatar está na tela, perto do canto e sem tocar em caixa nenhuma. */
export async function conferirAvatarPresente(page: Page): Promise<void> {
  await expect(avatarMavi(page)).toBeVisible()
  const { cobertos, deslocamento } = await lerAvatar(page)
  expect(cobertos).toEqual([])
  expect(deslocamento).toBeLessThanOrEqual(LIMITES_DO_AVATAR.subida)
  expect(deslocamento).toBeGreaterThanOrEqual(-LIMITES_DO_AVATAR.descida)
}

export interface VarreduraDoAvatar {
  cobertos: string[]
  /** Rolagens com vão e sem o card da Mavi na tela em que o avatar sumiu. */
  sumicos: string[]
  /** Rolagens sem o card da Mavi na tela em que o avatar não apareceu, com ou sem vão. */
  ausencias: number[]
  /** Rolagens em que o avatar parou longe do canto. */
  saltos: string[]
  posicoes: number
  visivelEm: number
}

/** Desce a página inteira e confere o avatar parado em cada posição (H20). */
export async function varrerAvatar(page: Page, passo: number): Promise<VarreduraDoAvatar> {
  const fim = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
  const varredura: VarreduraDoAvatar = {
    cobertos: [],
    sumicos: [],
    ausencias: [],
    saltos: [],
    posicoes: 0,
    visivelEm: 0,
  }
  for (let y = 0; y <= fim; y += passo) {
    await page.evaluate((topo) => window.scrollTo({ top: topo, behavior: 'instant' }), y)
    await page.waitForTimeout(ESPERA_DO_AVATAR_MS)
    const { visivel, cobertos, deslocamento, haVao, cardNaTela } = await lerAvatar(page)
    varredura.posicoes++
    varredura.cobertos.push(...cobertos.map((texto) => `y=${y}: ${texto}`))
    if (!visivel) {
      if (!cardNaTela) varredura.ausencias.push(y)
      if (haVao && !cardNaTela) varredura.sumicos.push(`y=${y}`)
      continue
    }
    varredura.visivelEm++
    if (deslocamento > LIMITES_DO_AVATAR.subida || deslocamento < -LIMITES_DO_AVATAR.descida) {
      varredura.saltos.push(`y=${y}: ${deslocamento}px`)
    }
  }
  return varredura
}
