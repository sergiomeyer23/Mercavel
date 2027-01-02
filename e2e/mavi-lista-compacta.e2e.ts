import { readFileSync } from 'node:fs'
import { expect, test } from 'playwright/test'
import type { Locator, Page } from 'playwright/test'

// Cupom da lista dentro da conversa (layout aprovado em 01/01/2027), contra o servidor real:
// linha única de 52px, só a conversa rola, "Comparar preços" e campo sempre à vista.

const produtos = JSON.parse(readFileSync(new URL('../src/data/products.json', import.meta.url), 'utf8')) as {
  id: string
  n: string
}[]
const precos = JSON.parse(readFileSync(new URL('../src/data/prices.json', import.meta.url), 'utf8')) as {
  p: string
}[]
const nomesPorId = new Map(produtos.map((produto) => [produto.id, produto.n]))
const idsComPreco = [...new Set(precos.map((preco) => preco.p))].filter((id) => nomesPorId.has(id))

function estadoSemeado(quantidade: number, quantidades?: number[]): string {
  const linhas = idsComPreco.slice(0, quantidade).map((produtoId, indice) => ({
    pedido: {
      linhaId: `semeada-${indice}`,
      textoOriginal: nomesPorId.get(produtoId) ?? produtoId,
      termo: (nomesPorId.get(produtoId) ?? produtoId).toLowerCase(),
      quantidadeCompra: quantidades?.[indice] ?? 1,
      unidadeCompra: 'un',
      marca: null,
      tamanhoEmbalagem: null,
      restricoes: [],
      origem: 'manual',
    },
    estado: { tipo: 'resolvido', produtoId, generico: false, padraoEscolhido: false },
  }))
  return JSON.stringify({
    versao: 1,
    revisao: 1,
    versaoBase: null,
    linhas,
    preferencias: { mercadosClube: [] },
    atualizadoEm: '2026-12-31T12:00:00.000Z',
  })
}

async function abrirCupom(page: Page, quantidade: number, quantidades?: number[]): Promise<void> {
  const estado = estadoSemeado(quantidade, quantidades)
  await page.addInitScript((valor) => localStorage.setItem('mavi-estado-v1', valor), estado)
  await page.goto('/mavi')
  await page.getByRole('button', { name: 'Continuar minha lista' }).click()
  await expect(
    page.getByRole('heading', { name: `Sua lista · ${quantidade} itens`, exact: true }),
  ).toBeVisible()
}

function linhasDoCupom(page: Page): Locator {
  return page.getByTestId('itens-da-lista-mavi').locator('> li')
}

async function caixa(alvo: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const medida = await alvo.boundingBox()
  if (!medida) throw new Error('recebeu elemento sem caixa na tela, esperava elemento visível')
  return medida
}

test.describe('computador 1280×720', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  test('lista vazia: mensagem e chips, sem cupom e sem comparar', async ({ page }) => {
    await page.goto('/mavi')
    await expect(
      page.getByText('Oi! Me fala o que você precisa comprar que eu monto sua lista.', { exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Arroz, feijão e leite' })).toBeVisible()
    await page.getByRole('button', { name: 'Colar minha lista' }).click()
    await expect(page.getByLabel('Sua lista ou pergunta para a Mavi')).toBeFocused()
    await expect(page.getByText('Comparar preços', { exact: true })).toHaveCount(0)
  })

  test('linha única de 52px e seletor de 40px', async ({ page }) => {
    await abrirCupom(page, 4)
    await expect(linhasDoCupom(page)).toHaveCount(4)
    const primeira = await caixa(linhasDoCupom(page).first().locator('> div').first())
    // boundingBox devolve fração de subpixel (51,99998): a folga aqui é de 0,05px
    expect(primeira.height).toBeCloseTo(52, 1)
    expect((await caixa(linhasDoCupom(page).first().getByRole('group'))).height).toBe(40)
  })

  test('20 itens: só a conversa rola; Comparar preços e campo ficam fixos', async ({ page }) => {
    await abrirCupom(page, 20)
    await expect(linhasDoCupom(page)).toHaveCount(20)
    const comparar = page.getByRole('button', { name: 'Comparar preços', exact: true })
    const campo = page.getByLabel('Sua lista ou pergunta para a Mavi')
    const antes = [(await caixa(comparar)).y, (await caixa(campo)).y]
    const conversa = page.getByTestId('conversa-mavi')
    await conversa.evaluate((elemento) => elemento.scrollTo(0, elemento.scrollHeight))
    await expect(linhasDoCupom(page).last()).toBeInViewport()
    expect([(await caixa(comparar)).y, (await caixa(campo)).y]).toEqual(antes)
    expect(antes[0]).toBeLessThan(antes[1])
  })

  test('nome muito longo trunca e quantidade de dois dígitos cabe no seletor', async ({ page }) => {
    await abrirCupom(page, 3, [1, 12, 1])
    const linha = linhasDoCupom(page).nth(1)
    await expect(linha.getByRole('group').getByText('12', { exact: true })).toBeVisible()
    expect((await caixa(linha.getByRole('group'))).width).toBeLessThanOrEqual(112)
    const larguras = await linha.evaluate((elemento) => [elemento.scrollWidth, elemento.clientWidth])
    expect(larguras[0]).toBeLessThanOrEqual(larguras[1])
    const overflow = await linha
      .locator('p span')
      .first()
      .evaluate((elemento) => getComputedStyle(elemento).textOverflow)
    expect(overflow).toBe('ellipsis')
  })

  test('aumentar, diminuir e tirar o item pelo menos', async ({ page }) => {
    await abrirCupom(page, 2)
    const primeira = linhasDoCupom(page).first()
    const quantidade = primeira.getByRole('group').locator('span')
    await primeira.getByRole('button', { name: /^Aumentar quantidade de / }).click()
    await expect(quantidade).toHaveText('2')
    await primeira.getByRole('button', { name: /^Diminuir quantidade de / }).click()
    await expect(quantidade).toHaveText('1')
    await linhasDoCupom(page)
      .nth(1)
      .getByRole('button', { name: /^Diminuir quantidade de / })
      .click()
    await expect(linhasDoCupom(page)).toHaveCount(1)
    await expect(page.getByRole('heading', { name: 'Sua lista · 1 item', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Lista · 1', exact: true })).toBeVisible()
  })
})

test.describe('celular: campo de mensagem fixo', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('em /mavi o campo e o Enviar ficam visíveis ao rolar e com o teclado aberto', async ({ page }) => {
    await page.goto('/mavi')
    const campo = page.getByLabel('Sua lista ou pergunta para a Mavi')
    const enviar = page.getByRole('button', { name: 'Enviar mensagem' })

    for (const texto of ['arroz 5kg', 'café 500g', 'feijão carioca 1kg', 'leite', 'açúcar 1kg']) {
      await campo.fill(texto)
      await enviar.click()
      await expect(campo).toHaveValue('')
      await expect(page.getByText('A Mavi está pensando…')).toHaveCount(0)
      await expect(page.getByText(/na lista\.|entrou\.|entraram\./).last()).toBeVisible()
    }

    await page.getByTestId('conversa-mavi').evaluate((elemento) => {
      elemento.scrollTop = elemento.scrollHeight
    })
    await expect(campo).toBeInViewport()
    await expect(enviar).toBeInViewport()

    // Teclado aberto encolhe a altura visual: o campo acompanha e continua visível.
    await page.setViewportSize({ width: 390, height: 520 })
    await campo.focus()
    await expect(campo).toBeInViewport({ ratio: 1 })
    await expect(enviar).toBeInViewport({ ratio: 1 })
  })

  test('no widget o campo também fica visível com o teclado aberto', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Abrir a Mavi para montar lista' }).click()
    const dialogo = page.getByRole('dialog', { name: 'Mavi, assistente de compras do Mercavel' })
    const campo = dialogo.getByLabel('Sua lista ou pergunta para a Mavi')
    await campo.fill('arroz 5kg')
    await dialogo.getByRole('button', { name: 'Enviar mensagem' }).click()
    await expect(dialogo.getByText(/Arroz entrou\./)).toBeVisible()

    await page.setViewportSize({ width: 390, height: 520 })
    await campo.focus()
    await expect(campo).toBeInViewport({ ratio: 1 })
    await expect(dialogo.getByRole('button', { name: 'Enviar mensagem' })).toBeInViewport({ ratio: 1 })
  })
})
