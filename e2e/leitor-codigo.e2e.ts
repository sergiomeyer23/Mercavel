import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

// câmera de mentira: demora para abrir (como o pedido de permissão) e conta o que ficou ligado.
// Sem código informado o leitor nunca acha nada, então só o fechamento do componente desliga a câmera.
const ATRASO_DA_CAMERA = 500

async function cameraDeMentira(page: Page, codigo?: string) {
  await page.addInitScript(({ atraso, codigo }) => {
    const faixas: MediaStreamTrack[] = []
    Object.assign(window, {
      faixas,
      BarcodeDetector: class {
        detect = async () => (codigo ? [{ rawValue: codigo }] : [])
      },
    })
    navigator.mediaDevices.getUserMedia = async () => {
      await new Promise((r) => setTimeout(r, atraso))
      const tela = document.createElement('canvas')
      tela.getContext('2d')?.fillRect(0, 0, 10, 10)
      const fluxo = tela.captureStream(10)
      faixas.push(...fluxo.getTracks())
      return fluxo
    }
  }, { atraso: ATRASO_DA_CAMERA, codigo })
}

const contar = (page: Page) =>
  page.evaluate(() => {
    const { faixas } = window as unknown as { faixas: MediaStreamTrack[] }
    return { abertas: faixas.length, ligadas: faixas.filter((f) => f.readyState === 'live').length }
  })

test('fechar o leitor antes de a câmera abrir não deixa a câmera ligada', async ({ page }) => {
  await cameraDeMentira(page)
  await page.goto('/supermercados')
  await page.getByRole('button', { name: 'escanear código de barras' }).click()
  await expect(page.locator('video')).toBeVisible()
  await page.getByRole('button', { name: 'escanear código de barras' }).click()
  await page.waitForTimeout(ATRASO_DA_CAMERA * 3)
  expect(await contar(page)).toEqual({ abertas: 1, ligadas: 0 })
})

test('digitar na tela de envio não reabre a câmera, e fechar o leitor desliga tudo', async ({ page }) => {
  await cameraDeMentira(page)
  await page.goto('/contribuir')
  await page.getByRole('button', { name: 'escanear', exact: true }).click()
  await page.waitForTimeout(ATRASO_DA_CAMERA * 2)
  await page.getByLabel('produto que você está vendo').pressSequentially('arroz', { delay: 100 })
  await page.waitForTimeout(ATRASO_DA_CAMERA * 3)
  const durante = await contar(page)
  await page.getByRole('button', { name: 'fechar leitor' }).click()
  await page.waitForTimeout(ATRASO_DA_CAMERA * 3)
  const depois = await contar(page)
  expect({ abertas: durante.abertas, ligadasDepoisDeFechar: depois.ligadas }).toEqual({ abertas: 1, ligadasDepoisDeFechar: 0 })
})

test('ler um código entrega o resultado e desliga a câmera', async ({ page }) => {
  await cameraDeMentira(page, '0000000000000')
  await page.goto('/supermercados')
  await page.getByRole('button', { name: 'escanear código de barras' }).click()
  await expect(page.getByText('Esse produto ainda não está na base')).toBeVisible()
  expect(await contar(page)).toEqual({ abertas: 1, ligadas: 0 })
})
