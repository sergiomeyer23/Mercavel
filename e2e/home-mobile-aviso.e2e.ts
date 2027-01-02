import { expect, test } from 'playwright/test'
import type { Locator, Page } from 'playwright/test'
import {
  TELA_360,
  TELA_390,
  abrirHome,
  avatarMavi,
  fotografar,
  rolarAte,
  secaoDiferencas,
} from './apoio-home-mobile'

// Barra "Adicionado para comparar" na home do celular (decisão do Sérgio em 02/01/2027): embaixo, acima do
// avatar da Mavi, 16px de margem, até 56px de altura, 5 segundos, uma só, sem cobrir preço nem botão.

const ALTURA_DO_TOPO_FIXO_PX = 60
const ESPERA_PARADA_MS = 260

const aviso = (page: Page): Locator => page.getByTestId('aviso-compacto')
const botaoAdicionar = (page: Page, nome: string): Locator =>
  page.getByRole('button', { name: `Adicionar ${nome} para comparar` })

interface LeituraDoAviso {
  cobertos: string[]
  /** Distância entre a base da barra e a borda de baixo da tela. */
  distanciaDaBase: number
  /** Espaço entre a barra e o avatar; null com o avatar escondido. */
  espacoAteAvatar: number | null
}

/** Mede a caixa inteira de cada preço, botão, link, chip, campo e do avatar contra a da barra. */
async function lerAviso(page: Page): Promise<LeituraDoAviso> {
  return aviso(page).evaluate((barra, topoFixo) => {
    const a = barra.getBoundingClientRect()
    const alvos =
      'header a, header button, main a, main button, main label, main input, footer a, footer button'
    const precos = Array.from(document.querySelectorAll('main *')).filter((el) =>
      Array.from(el.childNodes).some(
        (no) => no.nodeType === Node.TEXT_NODE && /R\$/.test(no.textContent ?? ''),
      ),
    )
    const avatar = document.querySelector('button[data-avatar="true"]')
    const avatarVisivel = !!avatar && getComputedStyle(avatar).visibility === 'visible'
    const cobertos = [
      ...document.querySelectorAll(alvos),
      ...precos,
      ...(avatarVisivel ? [avatar, ...avatar.querySelectorAll('[data-testid="selo-mavi"]')] : []),
    ]
      .filter((el) => getComputedStyle(el).visibility === 'visible' && !el.closest('.sr-only'))
      .filter((el) => {
        const r = el.getBoundingClientRect()
        // o que já passou por baixo do topo fixo é coberto por ele, não pela barra
        const aVista = !!el.closest('header') || r.bottom > topoFixo
        return (
          aVista &&
          r.width > 0 &&
          r.left < a.right &&
          r.right > a.left &&
          r.top < a.bottom &&
          r.bottom > a.top
        )
      })
      .map((el) => `<${el.tagName}> ${el.textContent?.trim().slice(0, 40)}`)
    return {
      cobertos,
      distanciaDaBase: window.innerHeight - a.bottom,
      espacoAteAvatar: avatarVisivel ? avatar.getBoundingClientRect().top - a.bottom : null,
    }
  }, ALTURA_DO_TOPO_FIXO_PX)
}

/** Toca no primeiro + inteiro na tela, sem rolar; false se não houver nenhum à vista. */
async function adicionarSemRolar(page: Page): Promise<boolean> {
  return secaoDiferencas(page)
    .locator('li button')
    .evaluateAll((botoes, topoFixo) => {
      const alvo = botoes.find((botao) => {
        const r = botao.getBoundingClientRect()
        return r.top >= topoFixo && r.bottom <= window.innerHeight
      })
      if (alvo instanceof HTMLElement) alvo.click()
      return !!alvo
    }, ALTURA_DO_TOPO_FIXO_PX)
}

for (const [tamanho, tela] of [
  ['390x844', TELA_390],
  ['360x740', TELA_360],
] as const) {
  test.describe(tamanho, () => {
    test.use(tela)

    test('o aviso fica embaixo, acima do avatar, com a medida pedida e o logo à vista', async ({ page }) => {
      await abrirHome(page)
      await rolarAte(page, secaoDiferencas(page))
      await botaoAdicionar(page, 'Arroz branco 5 kg').click()
      await expect(aviso(page)).toHaveCSS('opacity', '1')
      await fotografar(page, `15-produto-adicionado-${tamanho}`)

      const caixa = (await aviso(page).boundingBox())!
      expect(caixa.x).toBe(16)
      expect(caixa.x + caixa.width).toBe(tela.viewport.width - 16)
      expect(caixa.height).toBeLessThanOrEqual(56)
      expect(caixa.y).toBeGreaterThan(tela.viewport.height / 2)
      await expect(avatarMavi(page)).toBeVisible()
      const { cobertos, espacoAteAvatar } = await lerAviso(page)
      expect(cobertos).toEqual([])
      expect(espacoAteAvatar).toBeGreaterThanOrEqual(8)

      await expect(aviso(page).getByText('Adicionado para comparar')).toBeVisible()
      const link = aviso(page).getByRole('link', { name: 'Ver comparação' })
      await expect(link).toHaveAttribute('href', '/lista?aba=comparar')
      expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44)
      const sobra = await aviso(page).evaluate((barra) => barra.clientWidth - barra.scrollWidth)
      expect(sobra).toBe(0)
      await expect(page.getByRole('link', { name: 'Mercavel, página inicial' })).toBeInViewport({ ratio: 1 })
    })

    for (const cenario of ['padrao', 'nome-longo', 'preco-herdado', 'coleta-velha']) {
      test(`o aviso não cobre preço, botão, chip nem avatar em nenhuma rolagem (${cenario})`, async ({
        page,
      }) => {
        test.setTimeout(60_000)
        await abrirHome(page, cenario)
        const fim = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
        const cobertos: string[] = []
        const alturas: number[] = []
        for (let y = 0; y <= fim; y += 23) {
          await page.evaluate((topo) => window.scrollTo({ top: topo, behavior: 'instant' }), y)
          await page.waitForTimeout(ESPERA_PARADA_MS)
          if (!(await adicionarSemRolar(page))) continue
          await expect(aviso(page)).toHaveCSS('opacity', '1')
          await page.waitForTimeout(50)
          const leitura = await lerAviso(page)
          cobertos.push(...leitura.cobertos.map((texto) => `y=${y}: ${texto}`))
          alturas.push(Math.round(leitura.distanciaDaBase))
        }
        const resumo = `${alturas.length} paradas; da base: ${Math.min(...alturas)} a ${Math.max(...alturas)}px`
        test.info().annotations.push({ type: 'aviso', description: resumo })
        console.log(`[aviso ${tamanho} ${cenario}] ${resumo}; cobertos: ${cobertos.length}`)
        expect(alturas.length).toBeGreaterThan(10)
        expect(cobertos).toEqual([])
      })
    }
  })
}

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
