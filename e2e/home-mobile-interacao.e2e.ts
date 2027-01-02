import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'
import {
  TELA_390,
  abrirHome,
  avatarMavi,
  fotografar,
  linhas,
  rolarAte,
  secaoDiferencas,
} from './apoio-home-mobile'

// Comportamento da home no celular: adicionar, abrir produto e voltar, menu global e Mavi.

test.use(TELA_390)

const menu = (page: Page) => page.getByRole('dialog', { name: 'Menu' })
const rolagem = (page: Page): Promise<number> => page.evaluate(() => window.scrollY)

async function nomesDosEventos(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (
      window as unknown as { __mercavelEventos: { nome: string; dados?: { origem?: string } }[] }
    ).__mercavelEventos.map((e) => `${e.nome}:${e.dados?.origem ?? ''}`),
  )
}

test('o + põe na comparação e na lista, atualiza os contadores e persiste', async ({ page }) => {
  await page.addInitScript(() => Object.assign(window, { __mercavelEventos: [] }))
  await abrirHome(page)
  await rolarAte(page, secaoDiferencas(page))
  const antes = await rolagem(page)
  await page.getByRole('button', { name: 'Adicionar Arroz branco 5 kg para comparar' }).click()

  await expect(page.getByRole('button', { name: 'Arroz branco 5 kg já está na lista' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Lista com 4 itens pendentes', exact: true })).toBeVisible()
  await expect(page.getByTestId('selo-mavi')).toHaveText('4')
  expect(await rolagem(page)).toBe(antes)
  expect(await nomesDosEventos(page)).toEqual(['produto_adicionado_cesta:home'])
  expect(await page.evaluate(() => localStorage.getItem('cesta'))).toBe(
    '[{"productId":"teste-arroz","qtd":1}]',
  )

  // lugar, medida e tempo do aviso ficam em home-mobile-aviso.e2e.ts
  const aviso = page.getByTestId('aviso-compacto')
  await expect(aviso).toContainText('Arroz branco 5 kg')
  await page.getByRole('button', { name: 'Adicionar Café em pó 500 g para comparar' }).click()
  await expect(aviso).toHaveCount(1)
  await expect(aviso).toContainText('Café em pó 500 g')

  // repetido soma a quantidade, como no resto do site, sem linha nova na lista
  await page.getByRole('button', { name: 'Arroz branco 5 kg já está na lista' }).click()
  await expect(page.getByTestId('selo-mavi')).toHaveText('5')

  await page.reload()
  await expect(page.getByRole('button', { name: 'Arroz branco 5 kg já está na lista' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Continuar lista com 5 itens pendentes' })).toBeVisible()
  await expect(page.getByTestId('selo-mavi')).toHaveText('5')
})

// Sem cenário: o produto precisa ter página de verdade.
test('abrir um produto e voltar devolve a ordem e a rolagem', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('radio', { name: 'Maior diferença' }).check()
  await rolarAte(page, secaoDiferencas(page))
  const antes = await rolagem(page)
  const alvo = linhas(page).nth(2).getByRole('link')
  const destino = await alvo.getAttribute('href')
  await alvo.click()
  await expect(page).toHaveURL(new RegExp(`${destino}$`))
  // compartilhar fica a um toque daqui, dois a partir da linha
  await expect(
    page
      .getByRole('link', { name: /WhatsApp/ })
      .or(page.getByRole('button', { name: /WhatsApp/ }))
      .first(),
  ).toBeVisible()

  await page.goBack()
  await expect(page.getByRole('radio', { name: 'Maior diferença' })).toBeChecked()
  await expect.poll(async () => Math.abs((await rolagem(page)) - antes)).toBeLessThanOrEqual(2)
})

test('menu: grupos, números, foco preso e fechar por X, Esc e voltar sem perder a rolagem', async ({
  page,
}) => {
  await abrirHome(page)
  await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }))
  const abrir = page.getByRole('button', { name: 'Abrir menu' })
  await abrir.click()
  await expect(menu(page)).toBeVisible()
  await expect(menu(page).getByRole('group')).toHaveCount(4)
  for (const texto of [
    '5.507 produtos em Cascavel',
    'Bombavel · 35 postos',
    'Medivel · 73.482 preços',
    '3 pendentes',
  ]) {
    await expect(menu(page).getByText(texto, { exact: true })).toBeVisible()
  }
  await expect(menu(page).getByRole('searchbox')).toHaveAttribute('placeholder', 'buscar em tudo...')
  const destinos = await menu(page)
    .getByRole('navigation')
    .getByRole('link')
    .evaluateAll((links) => links.map((a) => a.getAttribute('href')))
  expect(destinos).toEqual([
    '/supermercados',
    '/bomba',
    '/medivel',
    '/categorias',
    '/clubes',
    '/dashboard',
    '/mercados',
    '/precificacao',
    '/#como-funciona',
    '/#origem-precos',
    '/contribuir',
  ])
  const baixos = await menu(page)
    .locator('a, button, input')
    .evaluateAll((alvos) =>
      alvos.filter((a) => a.getBoundingClientRect().height < 44).map((a) => a.textContent),
    )
  expect(baixos).toEqual([])
  await fotografar(page, '16-menu-aberto-390x844')

  for (let i = 0; i < 20; i++) {
    await page.keyboard.press(i < 16 ? 'Tab' : 'Shift+Tab')
    expect(await menu(page).evaluate((janela) => janela.contains(document.activeElement))).toBe(true)
  }

  const jeitosDeFechar = [
    () => menu(page).getByRole('button', { name: 'Fechar menu' }).click(),
    () => page.keyboard.press('Escape'),
    () => page.goBack(),
  ]
  for (const [i, fechar] of jeitosDeFechar.entries()) {
    if (i > 0) await abrir.click()
    await expect(menu(page)).toBeVisible()
    await fechar()
    await expect(menu(page)).toHaveCount(0)
    await expect(abrir).toBeFocused()
    await expect(page).toHaveURL(/\/\?cenario=padrao$/)
    expect(Math.abs((await rolagem(page)) - 600)).toBeLessThanOrEqual(2)
  }
})

test('menu sem pendentes: some a linha Continuar lista', async ({ page }) => {
  await abrirHome(page, 'padrao', { pendentes: 0 })
  await page.getByRole('button', { name: 'Abrir menu' }).click()
  await expect(menu(page).getByText('Continuar lista')).toHaveCount(0)
  await fotografar(page, '17-menu-sem-pendentes-390x844')
})

test('menu: destino abre, e voltar cai na home, não no menu', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Abrir menu' }).click()
  await menu(page).getByRole('link', { name: 'Categorias' }).click()
  await expect(page).toHaveURL(/\/categorias$/)
  await expect(menu(page)).toHaveCount(0)
  await page.goBack()
  await expect(page).toHaveURL(/:\d+\/$/)
  await expect(menu(page)).toHaveCount(0)
})

test('menu: Como funciona e De onde vêm os preços levam à seção, na home e de outra página', async ({
  page,
}) => {
  for (const origem of ['/', '/categorias']) {
    for (const nome of ['Como funciona', 'De onde vêm os preços']) {
      await page.goto(origem)
      await page.getByRole('button', { name: 'Abrir menu' }).click()
      await menu(page).getByRole('link', { name: nome }).click()
      await expect(menu(page)).toHaveCount(0)
      await expect(page.getByRole('heading', { name: nome }).locator('visible=true')).toBeInViewport()
    }
  }
})

test('menu em outra página: números vêm do resumo do site', async ({ page }) => {
  await page.goto('/categorias')
  await page.getByRole('button', { name: 'Abrir menu' }).click()
  await expect(menu(page).getByText(/^Bombavel · \d+ postos$/)).toBeVisible()
  await expect(menu(page).getByText(/^[\d.]+ produtos em Cascavel$/)).toBeVisible()
})

test('Mavi: o avatar some com o card à vista, volta depois, e fechar mantém a rolagem', async ({ page }) => {
  await abrirHome(page)
  await expect(avatarMavi(page)).toBeVisible()
  const medida = await avatarMavi(page).boundingBox()
  expect(medida?.width).toBe(48)
  expect(medida?.height).toBe(48)

  await rolarAte(page, page.getByRole('heading', { name: 'Bora montar sua lista?' }))
  await expect(avatarMavi(page)).toBeHidden()
  const antes = await rolagem(page)
  const montar = page.getByRole('button', { name: 'Montar com a Mavi' })
  await montar.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(montar).toBeFocused()
  expect(Math.abs((await rolagem(page)) - antes)).toBeLessThanOrEqual(2)

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
  await expect(avatarMavi(page)).toBeVisible()
})
