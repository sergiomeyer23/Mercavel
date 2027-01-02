import type { Page } from 'playwright/test'

const FORA_DO_SITE = /^https:\/\/(?!localhost)/
const IMAGEM_VAZIA = '<svg xmlns="http://www.w3.org/2000/svg"/>'

/**
 * As linhas da home no celular trazem a foto da loja do mercado. Aqui ela vira uma imagem vazia: teste
 * de comportamento não pode depender de a loja estar no ar. Só imagem; outro pedido externo segue igual.
 */
export async function simularFotosExternas(page: Page): Promise<void> {
  await page.route(FORA_DO_SITE, (rota) =>
    rota.request().resourceType() === 'image'
      ? rota.fulfill({ contentType: 'image/svg+xml', body: IMAGEM_VAZIA })
      : rota.fallback(),
  )
}
