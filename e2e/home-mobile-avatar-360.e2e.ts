import { expect, test } from 'playwright/test'
import {
  TELA_360,
  abrirHome,
  avatarMavi,
  lerAvatar,
  rolarAte,
  secaoDiferencas,
  varrerAvatar,
} from './apoio-home-mobile'

// EXCEÇÃO ACEITA PELO SÉRGIO EM 02/01/2027, só na largura estreita (360) e só no topo da home: o avatar da
// Mavi começa escondido. Limiar: ele busca vão livre até 112px acima ou 12px abaixo do canto
// (use-lugar-livre.ts); no topo, em 360x740, o vão mais próximo fica a ~138px. Ele aparece na primeira
// parada de rolagem em que um vão entra nessa janela. Em 390 o avatar aparece já no topo
// (home-mobile.e2e.ts, "primeira tela"), e isso não muda.

test.use(TELA_360)

const PASSO_PX = 23

test('exceção 360: escondido no topo por falta de vão, aparece na primeira parada em que há um', async ({
  page,
}) => {
  test.setTimeout(60_000)
  await abrirHome(page)
  await page.waitForTimeout(260)
  const topo = await lerAvatar(page)
  expect(topo.visivel).toBe(false)
  expect(topo.haVao).toBe(false)

  const { ausencias, sumicos, cobertos, posicoes } = await varrerAvatar(page, PASSO_PX)
  const descricao = `sem o card na tela, ausente em y=${ausencias.join(', ')} (de ${posicoes} paradas)`
  test.info().annotations.push({ type: 'excecao-360', description: descricao })
  console.log(`[excecao-360] ${descricao}`)
  expect(cobertos).toEqual([])
  expect(sumicos, 'escondido havendo vão').toEqual([])
  // a exceção é do topo: as ausências são as primeiras paradas, seguidas, e nenhuma depois
  expect(ausencias).toEqual(ausencias.map((_, i) => i * PASSO_PX))
})

test('depois de aparecer, some com o card da Mavi e volta quando ele sai; escondido, fica fora do foco', async ({
  page,
}) => {
  await abrirHome(page)
  await rolarAte(page, secaoDiferencas(page))
  await expect(avatarMavi(page)).toBeVisible()
  await expect(page.getByTestId('selo-mavi')).toHaveText('3')

  await rolarAte(page, page.getByRole('heading', { name: 'Bora montar sua lista?' }))
  await expect(avatarMavi(page)).toBeHidden()
  await expect(page.getByTestId('selo-mavi')).toBeHidden()
  const recebeuFoco = await avatarMavi(page).evaluate((avatar: HTMLElement) => {
    avatar.focus()
    return document.activeElement === avatar
  })
  expect(recebeuFoco).toBe(false)

  await rolarAte(page, secaoDiferencas(page))
  await expect(avatarMavi(page)).toBeVisible()
  await expect(page.getByTestId('selo-mavi')).toHaveText('3')
})

test('a entrada do avatar só anima a opacidade, e nem isso com redução de movimento', async ({ page }) => {
  await abrirHome(page)
  await rolarAte(page, secaoDiferencas(page))
  await expect(avatarMavi(page)).toBeVisible()
  await expect(avatarMavi(page)).toHaveCSS('transition-property', 'none')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(avatarMavi(page)).toHaveCSS('transition-property', 'opacity')
})
