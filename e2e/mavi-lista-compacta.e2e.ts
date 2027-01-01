import { readFileSync } from 'node:fs'
import { expect, test } from 'playwright/test'
import type { Locator, Page } from 'playwright/test'

// Critérios de aceite do layout compacto da lista (31/12): painel de 320px,
// linha de ~40px, cabeçalho e rodapé fixos, rolagem só nos itens.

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

async function abrirPaginaDaMavi(page: Page, quantidade: number, quantidades?: number[]): Promise<void> {
  const estado = estadoSemeado(quantidade, quantidades)
  await page.addInitScript((valor) => localStorage.setItem('mavi-estado-v1', valor), estado)
  await page.goto('/mavi')
  await expect(page.getByRole('heading', { name: 'Minha lista de compras', exact: true })).toBeVisible()
  await expect(
    page.getByText(quantidade === 1 ? '1 item' : `${quantidade} itens`, { exact: true }),
  ).toBeVisible()
}

function areaDeItens(page: Page): Locator {
  return page.getByTestId('itens-da-lista-mavi')
}

function linhasDaLista(page: Page): Locator {
  return areaDeItens(page).locator('ul > li')
}

async function caixa(alvo: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const medida = await alvo.boundingBox()
  if (!medida) throw new Error('recebeu elemento sem caixa na tela, esperava elemento visível')
  return medida
}

test.describe('computador 1280×720', () => {
  test.use({ viewport: { width: 1280, height: 720 } })

  test('lista vazia: estado legível, contagem e botão Montar a lista desabilitado', async ({ page }) => {
    await page.goto('/mavi')
    await expect(page.getByRole('heading', { name: 'Minha lista de compras', exact: true })).toBeVisible()
    await expect(page.getByText('0 itens', { exact: true })).toBeVisible()
    await expect(page.getByText(/Sua lista de compras está vazia/)).toBeVisible()
    await expect(page.getByRole('button', { name: /Montar a lista/ })).toBeDisabled()
  })

  test('painel com 320px e chat mais largo que a lista', async ({ page }) => {
    await abrirPaginaDaMavi(page, 4)
    const painel = await caixa(page.getByRole('complementary', { name: 'Sua lista montada pela Mavi' }))
    const conversa = await caixa(page.getByRole('region', { name: 'Conversa com a Mavi' }))
    expect(painel.width).toBe(320)
    // O site envolve as páginas num contêiner max-w-5xl: em /mavi o chat fica
    // com ~66% do painel (não os ~70% do modal solto). O fixo é os 320px.
    expect(conversa.width).toBeGreaterThan(painel.width)
  })

  test('4 itens ocupam só o topo do painel e a linha tem ~40px', async ({ page }) => {
    await abrirPaginaDaMavi(page, 4)
    await expect(linhasDaLista(page)).toHaveCount(4)
    const area = await caixa(areaDeItens(page))
    const ultima = await caixa(linhasDaLista(page).nth(3))
    expect(ultima.y + ultima.height).toBeLessThan(area.y + area.height * 0.6)
    const primeira = await caixa(linhasDaLista(page).first())
    expect(primeira.height).toBeGreaterThanOrEqual(40)
    expect(primeira.height).toBeLessThanOrEqual(44)
  })

  test('20 itens: só a área de itens rola, cabeçalho e Montar a lista ficam fixos', async ({ page }) => {
    await abrirPaginaDaMavi(page, 20)
    await expect(linhasDaLista(page)).toHaveCount(20)
    const cabecalhoAntes = await caixa(
      page.getByRole('heading', { name: 'Minha lista de compras', exact: true }),
    )
    const botaoAntes = await caixa(page.getByRole('link', { name: /Montar a lista/ }))
    // A resposta do recálculo pode remontar a lista e zerar a rolagem: insiste até ela ficar.
    await expect
      .poll(async () => {
        await areaDeItens(page).evaluate((elemento) => elemento.scrollTo(0, elemento.scrollHeight))
        return areaDeItens(page).evaluate((elemento) => elemento.scrollTop)
      })
      .toBeGreaterThan(0)
    const cabecalhoDepois = await caixa(
      page.getByRole('heading', { name: 'Minha lista de compras', exact: true }),
    )
    const botaoDepois = await caixa(page.getByRole('link', { name: /Montar a lista/ }))
    expect(cabecalhoDepois.y).toBe(cabecalhoAntes.y)
    expect(botaoDepois.y).toBe(botaoAntes.y)
  })

  test('nome muito longo trunca e quantidade de dois dígitos não desloca o stepper', async ({ page }) => {
    await abrirPaginaDaMavi(page, 3, [1, 12, 1])
    const linha = linhasDaLista(page).nth(1)
    const nome = linha.locator('span').first()
    const truncado = await nome.evaluate((elemento) => ({
      cliente: elemento.clientWidth,
      conteudo: elemento.scrollWidth,
      overflow: getComputedStyle(elemento).textOverflow,
    }))
    expect(truncado.conteudo).toBeGreaterThan(truncado.cliente)
    expect(truncado.overflow).toBe('ellipsis')
    const stepper = linha.locator('[aria-label="Quantidade"]')
    await expect(stepper).toBeVisible()
    await expect(linha.getByText('12 un', { exact: true })).toBeVisible()
    const caixaStepper = await caixa(stepper)
    expect(caixaStepper.width).toBeLessThanOrEqual(110)
  })

  test('aumentar, diminuir e remover continuam funcionando na linha compacta', async ({ page }) => {
    await abrirPaginaDaMavi(page, 2)
    const primeira = linhasDaLista(page).first()
    const quantidade = primeira.locator('[aria-label="Quantidade"] span')
    await primeira.getByRole('button', { name: /^Aumentar / }).click()
    await expect(quantidade).toHaveText('2 un')
    await primeira.getByRole('button', { name: /^Diminuir / }).click()
    await expect(quantidade).toHaveText('1 un')
    await linhasDaLista(page)
      .nth(1)
      .getByRole('button', { name: /^Remover / })
      .click()
    await expect(linhasDaLista(page)).toHaveCount(1)
    await expect(page.getByText('1 item', { exact: true })).toBeVisible()
  })
})

test.describe('widget em tela alta', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('12 itens visíveis sem rolagem na área de itens', async ({ page }) => {
    const estado = estadoSemeado(12)
    await page.addInitScript((valor) => localStorage.setItem('mavi-estado-v1', valor), estado)
    await page.goto('/')
    await page.getByRole('button', { name: 'Falar com a Mavi' }).click()
    const dialogo = page.getByRole('dialog', { name: 'Mavi, assistente de compras do Mercavel' })
    await expect(dialogo.getByText('12 itens', { exact: true })).toBeVisible()
    const area = dialogo.getByTestId('itens-da-lista-mavi')
    await expect(area.locator('ul > li')).toHaveCount(12)
    const medidas = await area.evaluate((elemento) => ({
      rolagem: elemento.scrollHeight,
      visivel: elemento.clientHeight,
    }))
    expect(medidas.rolagem).toBeLessThanOrEqual(medidas.visivel + 1)
    const ultima = await caixa(area.locator('ul > li').nth(11))
    const caixaArea = await caixa(area)
    expect(ultima.y + ultima.height).toBeLessThanOrEqual(caixaArea.y + caixaArea.height + 1)
  })
})

test.describe('celular: campo de mensagem fixo', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('em /mavi o campo e o Enviar ficam visíveis ao rolar e com o teclado aberto', async ({ page }) => {
    await page.goto('/mavi')
    const campo = page.getByLabel('Sua lista ou pergunta para a Mavi')
    const enviar = page.getByRole('button', { name: 'Enviar' })

    for (const texto of ['arroz 5kg', 'café 500g', 'feijão carioca 1kg', 'leite', 'açúcar 1kg']) {
      await campo.fill(texto)
      await enviar.click()
      await expect(page.getByText(/na lista\.|entrou\.|entraram\./).last()).toBeVisible()
    }

    const conversa = page.getByRole('region', { name: 'Conversa com a Mavi' })
    await conversa
      .locator('div.overflow-y-auto')
      .first()
      .evaluate((elemento) => {
        elemento.scrollTop = elemento.scrollHeight
      })
    await expect(campo).toBeInViewport()
    await expect(enviar).toBeInViewport()

    // Teclado aberto encolhe a altura visual: o campo acompanha e continua visível.
    await page.setViewportSize({ width: 390, height: 520 })
    await campo.focus()
    await expect(campo).toBeInViewport()
    await expect(enviar).toBeInViewport()
    const caixaCampo = await caixa(campo)
    expect(caixaCampo.y + caixaCampo.height).toBeLessThanOrEqual(520)
  })

  test('no widget o campo também fica visível com o teclado aberto', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Falar com a Mavi' }).click()
    const dialogo = page.getByRole('dialog', { name: 'Mavi, assistente de compras do Mercavel' })
    const campo = dialogo.getByLabel('Sua lista ou pergunta para a Mavi')
    await campo.fill('arroz 5kg')
    await dialogo.getByRole('button', { name: 'Enviar' }).click()
    await expect(dialogo.getByText(/Arroz entrou\./)).toBeVisible()

    await page.setViewportSize({ width: 390, height: 520 })
    await campo.focus()
    await expect(campo).toBeInViewport()
    await expect(dialogo.getByRole('button', { name: 'Enviar' })).toBeInViewport()
  })
})
