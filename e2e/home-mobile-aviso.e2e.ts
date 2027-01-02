import { expect, test } from 'playwright/test'
import type { Locator, Page } from 'playwright/test'
import {
  TELA_360,
  TELA_390,
  abrirHome,
  avatarMavi,
  fotografar,
  lerAvatar,
  linhas,
  rolarAte,
  secaoDiferencas,
} from './apoio-home-mobile'

// Barra "Adicionado para comparar" na home do celular: FIXA na base (decisão do Sérgio em 02/01/2027, que
// substitui a barra que procurava vão livre). Ela pode passar por cima do conteúdo que rola; não cobre o
// avatar da Mavi nem o + tocado, não muda de lugar e só some em 5 s ou no "Ver comparação".

const ESPERA_PARADA_MS = 260
const ALTURA_DO_TOPO_FIXO_PX = 60
const MARGEM_PX = 16
/** Coluna do avatar: 16 de margem, 48 dele e 8 de respiro. Vale com ele escondido também. */
const RESERVA_DO_AVATAR_PX = 72
const RESPIRO_DO_BOTAO_PX = 8
const ULTIMO_ITEM = 'Óleo de soja 900 ml'

const aviso = (page: Page): Locator => page.getByTestId('aviso-compacto')
const botaoAdicionar = (page: Page, nome: string): Locator =>
  page.getByRole('button', { name: `Adicionar ${nome} para comparar` })
const botaoDoUltimo = (page: Page): Locator => linhas(page).last().getByRole('button')

interface Caixa {
  x: number
  y: number
  width: number
  height: number
}

async function medirCaixa(alvo: Locator): Promise<Caixa> {
  return alvo.evaluate((el) => {
    const { x, y, width, height } = el.getBoundingClientRect()
    return { x, y, width, height }
  })
}

const seTocam = (a: Caixa, b: Caixa): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

const lerRolagem = (page: Page): Promise<number> => page.evaluate(() => window.scrollY)

async function rolarPara(page: Page, y: number): Promise<void> {
  await page.evaluate((topo) => window.scrollTo({ top: topo, behavior: 'instant' }), y)
  await page.waitForTimeout(ESPERA_PARADA_MS)
}

/** Rola até a base do alvo ficar a `distancia` px da base da tela. */
async function encostarNaBase(page: Page, alvo: Locator, distancia: number): Promise<void> {
  const { y, height } = await medirCaixa(alvo)
  const alturaDaTela = page.viewportSize()!.height
  await rolarPara(page, (await lerRolagem(page)) + y + height - (alturaDaTela - distancia))
}

function registrar(rotulo: string, medidas: Record<string, unknown>): void {
  const texto = JSON.stringify(medidas)
  test.info().annotations.push({ type: rotulo, description: texto })
  console.log(`[${rotulo}] ${texto}`)
}

for (const [tamanho, tela] of [
  ['390x844', TELA_390],
  ['360x740', TELA_360],
] as const) {
  test.describe(tamanho, () => {
    test.use(tela)

    function conferirLugarFixo(caixa: Caixa): void {
      expect(caixa.x).toBe(MARGEM_PX)
      expect(caixa.x + caixa.width).toBe(tela.viewport.width - RESERVA_DO_AVATAR_PX)
      expect(caixa.y + caixa.height).toBe(tela.viewport.height - MARGEM_PX)
      expect(caixa.height).toBeLessThanOrEqual(56)
    }

    test('fim da seção: barra fixa na base e rolagem mínima revela o + tocado', async ({ page }) => {
      await abrirHome(page)
      const botao = botaoDoUltimo(page)
      await encostarNaBase(page, botao, 4)
      const rolagemAntes = await lerRolagem(page)
      const botaoAntes = await medirCaixa(botao)
      await botaoAdicionar(page, ULTIMO_ITEM).click()
      await expect(aviso(page)).toBeVisible()
      await page.waitForTimeout(ESPERA_PARADA_MS)

      const barra = await medirCaixa(aviso(page))
      const botaoDepois = await medirCaixa(botao)
      const avatar = await medirCaixa(avatarMavi(page))
      const rolou = (await lerRolagem(page)) - rolagemAntes
      const avatarVisivel = await avatarMavi(page).isVisible()
      registrar(`fim-da-secao ${tamanho}`, { barra, botaoAntes, botaoDepois, rolou, avatar, avatarVisivel })
      await fotografar(page, `15-produto-adicionado-${tamanho}`)

      conferirLugarFixo(barra)
      expect(seTocam(barra, avatar)).toBe(false)
      expect(botaoDepois.y + botaoDepois.height).toBeLessThanOrEqual(barra.y)
      // mínima: só o que faltava para o botão ficar 8px acima da barra
      const faltava = botaoAntes.y + botaoAntes.height + RESPIRO_DO_BOTAO_PX - barra.y
      expect(Math.abs(rolou - faltava)).toBeLessThanOrEqual(1)
    })

    test('com o + já acima da barra, a página não rola', async ({ page }) => {
      await abrirHome(page)
      await encostarNaBase(page, botaoDoUltimo(page), 200)
      const antes = await lerRolagem(page)
      await botaoAdicionar(page, ULTIMO_ITEM).click()
      await expect(aviso(page)).toBeVisible()
      await page.waitForTimeout(ESPERA_PARADA_MS)
      expect(await lerRolagem(page)).toBe(antes)
    })

    test('avatar visível ou escondido, a barra fica no mesmo lugar', async ({ page }) => {
      await abrirHome(page)
      await rolarAte(page, secaoDiferencas(page))
      await expect(avatarMavi(page)).toBeVisible()
      await linhas(page).first().getByRole('button').click()
      await page.waitForTimeout(ESPERA_PARADA_MS)
      await expect(avatarMavi(page)).toBeVisible()
      const comAvatar = await medirCaixa(aviso(page))
      const avatar = await medirCaixa(avatarMavi(page))

      // a mesma barra, com o card da Mavi entrando na tela e escondendo o avatar
      await rolarAte(page, page.getByRole('heading', { name: 'Bora montar sua lista?' }))
      await expect(avatarMavi(page)).toBeHidden()
      const semAvatar = await medirCaixa(aviso(page))
      await fotografar(page, `18-adicionado-avatar-escondido-${tamanho}`)

      await rolarAte(page, secaoDiferencas(page))
      await expect(avatarMavi(page)).toBeVisible()
      const deVolta = await medirCaixa(aviso(page))
      registrar(`avatar ${tamanho}`, { comAvatar, avatar, semAvatar, deVolta })

      conferirLugarFixo(comAvatar)
      expect(seTocam(comAvatar, avatar)).toBe(false)
      expect(semAvatar).toEqual(comAvatar)
      expect(deVolta).toEqual(comAvatar)
    })

    test('a barra não some nem se mexe em nenhum quadro da rolagem', async ({ page }) => {
      await abrirHome(page)
      await rolarAte(page, secaoDiferencas(page))
      await linhas(page).first().getByRole('button').click()
      const antes = await medirCaixa(aviso(page))
      const rolagemAntes = await lerRolagem(page)
      const quadros = await aviso(page).evaluate(async (barra) => {
        const vistos = new Set<string>()
        for (let i = 0; i < 40; i++) {
          window.scrollBy({ top: 15, behavior: 'instant' })
          await new Promise(requestAnimationFrame)
          const { x, y, width, height } = barra.getBoundingClientRect()
          const { opacity, visibility } = getComputedStyle(barra)
          vistos.add(JSON.stringify({ x, y, width, height, opacity, visibility, naTela: barra.isConnected }))
        }
        return [...vistos]
      })
      await fotografar(page, `19-adicionado-pos-rolagem-${tamanho}`)
      const depois = await medirCaixa(aviso(page))
      const rolou = (await lerRolagem(page)) - rolagemAntes
      registrar(`pos-rolagem ${tamanho}`, { antes, depois, rolou, estadosVistos: quadros.length })

      expect(rolou).toBeGreaterThan(300)
      expect(quadros).toEqual([
        JSON.stringify({ ...antes, opacity: '1', visibility: 'visible', naTela: true }),
      ])
      conferirLugarFixo(depois)
    })

    test('texto e ação cabem na barra, com alvo de toque de 44px', async ({ page }) => {
      await abrirHome(page)
      await rolarAte(page, secaoDiferencas(page))
      await linhas(page).first().getByRole('button').click()
      await expect(aviso(page).getByText('Adicionado para comparar')).toBeVisible()
      const link = aviso(page).getByRole('link', { name: 'Ver comparação' })
      await expect(link).toHaveAttribute('href', '/lista?aba=comparar')
      expect((await medirCaixa(link)).height).toBeGreaterThanOrEqual(44)
      const estouros = await aviso(page).evaluate((barra) => {
        const limite = barra.getBoundingClientRect()
        return Array.from(barra.querySelectorAll('p, a'))
          .filter((el) => {
            const r = el.getBoundingClientRect()
            const saiu = r.right > limite.right || r.top < limite.top || r.bottom > limite.bottom
            return saiu || el.scrollWidth > el.clientWidth
          })
          .map((el) => el.textContent)
      })
      expect(estouros).toEqual([])
    })

    for (const cenario of ['padrao', 'nome-longo', 'preco-herdado', 'coleta-velha']) {
      test(`em toda rolagem: lugar fixo, sem cobrir o avatar nem o + tocado (${cenario})`, async ({
        page,
      }) => {
        test.setTimeout(90_000)
        await abrirHome(page, cenario)
        const fim = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
        const botoes = secaoDiferencas(page).locator('li button')
        const falhas: string[] = []
        const lugares = new Set<string>()
        let toques = 0
        for (let y = 0; y <= fim; y += 23) {
          await rolarPara(page, y)
          // o + mais baixo à vista é o pior caso
          const indice = await botoes.evaluateAll((todos, topoFixo) => {
            const aVista = todos.map((b) => {
              const r = b.getBoundingClientRect()
              return r.top >= topoFixo && r.bottom <= window.innerHeight
            })
            return aVista.lastIndexOf(true)
          }, ALTURA_DO_TOPO_FIXO_PX)
          if (indice < 0) continue
          const botao = botoes.nth(indice)
          await botao.evaluate((b: HTMLElement) => b.click())
          await page.waitForTimeout(ESPERA_PARADA_MS)
          toques++
          const barra = await medirCaixa(aviso(page))
          lugares.add(JSON.stringify(barra))
          if (seTocam(barra, await medirCaixa(botao))) falhas.push(`y=${y}: cobriu o + ${indice}`)
          const { visivel, cobertos } = await lerAvatar(page)
          if (visivel && seTocam(barra, await medirCaixa(avatarMavi(page)))) {
            falhas.push(`y=${y}: cobriu o avatar`)
          }
          falhas.push(...cobertos.map((texto) => `y=${y}: avatar sobre ${texto}`))
        }
        registrar(`varredura ${tamanho} ${cenario}`, {
          toques,
          lugares: [...lugares],
          falhas: falhas.length,
        })
        expect(toques).toBeGreaterThan(10)
        expect(falhas).toEqual([])
        expect(lugares.size).toBe(1)
      })
    }
  })
}

test.describe('movimento e ação', () => {
  test.use(TELA_390)

  test('sem redução de movimento a rolagem mínima também revela o +', async ({ page }) => {
    await abrirHome(page)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const botao = botaoDoUltimo(page)
    await encostarNaBase(page, botao, 4)
    await botaoAdicionar(page, ULTIMO_ITEM).click()
    const { y: topoDaBarra } = await medirCaixa(aviso(page))
    await expect
      .poll(async () => {
        const { y, height } = await medirCaixa(botao)
        return y + height
      })
      .toBeLessThanOrEqual(topoDaBarra)
  })

  test('"Ver comparação" leva à comparação e tira a barra', async ({ page }) => {
    await abrirHome(page)
    await rolarAte(page, secaoDiferencas(page))
    await linhas(page).first().getByRole('button').click()
    await aviso(page).getByRole('link', { name: 'Ver comparação' }).click()
    await expect(page).toHaveURL(/\/lista\?aba=comparar$/)
    await expect(page.getByText('Adicionado para comparar')).toHaveCount(0)
  })
})

test.describe('tempo do aviso', () => {
  test.use(TELA_390)

  test('em sequência a mesma barra se atualiza, recomeça os 5 segundos e some', async ({ page }) => {
    await page.clock.install({ time: new Date('2027-01-02T12:00:00-03:00') })
    await page.goto('/?cenario=padrao')
    await page.waitForLoadState('networkidle')
    await rolarAte(page, secaoDiferencas(page))
    // relógio parado: o teste conta o tempo, a lentidão da máquina não
    await page.clock.pauseAt(new Date('2027-01-02T12:10:00-03:00'))

    await botaoAdicionar(page, 'Arroz branco 5 kg').click()
    await expect(aviso(page)).toContainText('Arroz branco 5 kg')
    await aviso(page).evaluate((barra) => barra.setAttribute('data-primeira', 'sim'))

    await page.clock.runFor(3000)
    await botaoAdicionar(page, 'Café em pó 500 g').click()
    await expect(aviso(page)).toHaveCount(1)
    await expect(aviso(page)).toContainText('Café em pó 500 g')
    await expect(aviso(page)).toHaveAttribute('data-primeira', 'sim')

    await page.clock.runFor(4900)
    await expect(aviso(page)).toHaveCount(1)
    await page.clock.runFor(200)
    await expect(aviso(page)).toHaveCount(0)
  })
})
