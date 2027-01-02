import { join } from 'node:path'
import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'
import coletas from '../src/data/coletas.json' with { type: 'json' }
import { DOZE_ITENS, itensEmQuantidade, semearLista } from './apoio-lista-mobile'
import type { OpcoesDoCenario } from './apoio-lista-mobile'

// Evidência visual da lista no celular (despacho de 02/01/2027): dados semeados, preço estimado
// interceptado e movimento reduzido. Destino das imagens: LISTA_SCREENSHOTS_DIR.
const PASTA = process.env.LISTA_SCREENSHOTS_DIR ?? join('playwright-report', 'lista-mobile')
const TOTAL_DE_MERCADOS = Object.keys(coletas).length

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

async function abrirLista(page: Page, opcoes: OpcoesDoCenario = {}): Promise<void> {
  await semearLista(page, opcoes)
  await page.goto('/lista')
  await expect(page.locator('[data-lista-mobile]')).toBeVisible()
  await page.waitForLoadState('networkidle')
  await page.evaluate(() => document.fonts.ready)
}

async function fotografar(page: Page, nome: string): Promise<void> {
  await page.screenshot({ path: join(PASTA, `${nome}.png`), animations: 'disabled', caret: 'hide' })
}

async function conferirSemRolagemLateral(page: Page): Promise<void> {
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(sobra).toBeLessThanOrEqual(0)
}

/** Linhas inteiras entre a barra de adicionar e o rodapé. */
function contarItensVisiveis(page: Page): Promise<number> {
  return page.evaluate(() => {
    const teto = document.querySelector('[data-barra-de-adicionar]')!.getBoundingClientRect().bottom
    const piso = document.querySelector('[data-rodape-da-lista]')!.getBoundingClientRect().top
    return [...document.querySelectorAll('[data-item-da-lista]')].filter((linha) => {
      const { top, bottom } = linha.getBoundingClientRect()
      return top >= teto - 1 && bottom <= piso + 1
    }).length
  })
}

for (const [largura, altura, minimo] of [
  [390, 844, 10],
  [360, 740, 10],
] as const) {
  test(`fechada em ${largura}x${altura}: textos exatos, sem corte e sem elementos do site`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: altura })
    await abrirLista(page)
    await expect(page.getByText('≈ R$ 49,80')).toBeVisible()

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Minha lista')
    await expect(page.getByText('12 itens', { exact: true })).toBeVisible()
    await expect(page.getByText('1 de 12 pegos')).toBeVisible()
    await expect(page.getByText('Total estimado', { exact: true })).toBeVisible()
    await expect(page.getByTestId('total-da-lista')).toHaveText('R$ 286,40')
    await expect(page.getByTestId('total-dos-pegos')).toHaveText('Pegos R$ 27,95')
    await expect(
      page.getByRole('button', { name: `Comparar nos ${TOTAL_DE_MERCADOS} mercados` }),
    ).toBeInViewport({
      ratio: 1,
    })
    await expect(page.getByPlaceholder('Adicionar item ou falar com a Mavi')).toBeVisible()
    // L10: o placeholder cabe inteiro no campo
    const placeholder = await page.getByLabel('Adicionar item').evaluate((campo: HTMLInputElement) => {
      const estilo = getComputedStyle(campo)
      const letra = getComputedStyle(campo, '::placeholder')
      const caneta = document.createElement('canvas').getContext('2d')!
      caneta.font = letra.font
      caneta.letterSpacing = letra.letterSpacing
      const util = campo.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight)
      return { texto: caneta.measureText(campo.placeholder).width, util }
    })
    expect(placeholder.texto).toBeLessThanOrEqual(placeholder.util)

    // L02: nada do site nesta rota; a Mavi é uma só, dentro da barra
    await expect(page.getByPlaceholder('buscar em tudo...').locator('visible=true')).toHaveCount(0)
    await expect(page.getByRole('contentinfo')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Abrir a Mavi para montar lista' })).toHaveCount(1)

    // L07: riscado, só o Leite
    const riscados = await page.evaluate(() =>
      [...document.querySelectorAll('[data-nome-do-item]')]
        .filter((nome) => getComputedStyle(nome).textDecorationLine.includes('line-through'))
        .map((nome) => nome.textContent),
    )
    expect(riscados).toEqual(['Leite integral 1 L'])

    await conferirSemRolagemLateral(page)
    const visiveis = await contarItensVisiveis(page)
    test.info().annotations.push({ type: 'itens visíveis', description: `${largura}x${altura}: ${visiveis}` })
    console.log(`itens inteiros em ${largura}x${altura}: ${visiveis}`)
    await fotografar(page, `${largura === 390 ? '01' : '03'}_fechada-${largura}x${altura}`)
    expect(visiveis).toBeGreaterThanOrEqual(minimo)
  })

  test(`Café aberto em ${largura}x${altura}: controles inteiros e os outros itens no lugar`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: largura, height: altura })
    await abrirLista(page)
    await page.getByRole('button', { name: 'Abrir edição de Café em pó 500 g' }).click()

    await expect(page.getByLabel('Preço da gôndola de Café em pó 500 g')).toHaveValue('R$ 17,90')
    await expect(page.getByLabel('Quantidade', { exact: true })).toHaveValue('2 un')
    await expect(page.getByRole('button', { name: 'Pronto' })).toBeInViewport({ ratio: 1 })
    await expect(page.locator('[data-item-da-lista]')).toHaveCount(12)
    await expect(page.locator('[data-editor-do-item]')).toHaveCount(1)
    await conferirSemRolagemLateral(page)

    // L34: alvos de 44px no item aberto
    const pequenos = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          '[data-lista-mobile] button, [data-lista-mobile] a, [data-lista-mobile] select',
        ),
      ]
        .filter((alvo) => alvo.getClientRects().length > 0)
        .map((alvo) => ({
          nome: alvo.getAttribute('aria-label') ?? alvo.textContent,
          caixa: alvo.getBoundingClientRect(),
        }))
        .filter(({ caixa }) => caixa.height < 43.5 || caixa.width < 43.5)
        .map(({ nome, caixa }) => `${nome} ${caixa.width}x${caixa.height}`),
    )
    expect(pequenos).toEqual([])
    await fotografar(page, `${largura === 390 ? '02' : '04'}_cafe-aberto-${largura}x${altura}`)
  })
}

test('lista rolada: barra e progresso fino fixos, último item acima do rodapé, topo volta', async ({
  page,
}) => {
  await abrirLista(page, { itens: itensEmQuantidade(30) })
  const alturaAntes = await page.evaluate(() => document.documentElement.scrollHeight)
  await page.evaluate(() => window.scrollTo(0, 500))
  await expect(page.locator('[data-progresso-fino]')).toHaveCSS('opacity', '1')
  expect((await page.locator('[data-barra-de-adicionar]').boundingBox())?.y).toBe(0)
  await expect(page.getByRole('button', { name: 'Ações da lista' })).not.toBeInViewport()
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(alturaAntes)
  await fotografar(page, '05_rolada-barra-fixa-390x844')

  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const ultimo = await page.locator('[data-item-da-lista]').last().boundingBox()
  const rodape = await page.locator('[data-rodape-da-lista]').boundingBox()
  expect(ultimo!.y + ultimo!.height).toBeLessThanOrEqual(rodape!.y)
  await expect(page.locator('[data-item-da-lista]')).toHaveCount(30)
  await fotografar(page, '06_lista-longa-fim-390x844')

  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(page.getByRole('button', { name: 'Ações da lista' })).toBeInViewport()
  await expect(page.locator('[data-progresso-fino]')).toHaveCSS('opacity', '0')
})

test('folhas: ações, menu do site, trocar e compartilhar', async ({ page }) => {
  await abrirLista(page, {
    outras: [{ id: 'feira', nome: 'Feira', itens: DOZE_ITENS.slice(9, 11) }],
  })
  await page.getByRole('button', { name: 'Ações da lista' }).click()
  const acoes = page.getByRole('dialog', { name: 'Ações da lista' })
  const textos = await acoes.locator('button:not([aria-label="Fechar"]) > span:first-child').allTextContents()
  expect(textos).toEqual([
    'Histórico salvo',
    'Apenas pendentes',
    'Ordem de adição',
    'Fechar compra e conferir no caixa',
    'Backup desta lista',
    'Copiar lista',
    'Excluir lista',
    'Menu do site',
  ])
  await fotografar(page, '07_folha-acoes-390x844')

  await acoes.getByRole('button', { name: 'Menu do site' }).click()
  await expect(page.getByRole('dialog', { name: 'Menu do site' }).getByRole('link')).toHaveCount(12)
  await fotografar(page, '08_folha-menu-do-site-390x844')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Ações da lista' })).toBeFocused()

  await page.getByRole('button', { name: 'Trocar de lista' }).click()
  const trocar = page.getByRole('dialog', { name: 'Trocar de lista' })
  await expect(trocar.getByRole('button', { name: /Minha lista 11 pendentes/ })).toHaveAttribute(
    'aria-current',
    'true',
  )
  await fotografar(page, '09_folha-trocar-lista-390x844')
  await trocar.getByRole('button', { name: /Feira 2 pendentes/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Feira')
  await expect(page.getByText('0 de 2 pegos')).toBeVisible()
  await expect(page.getByTestId('total-da-lista')).toHaveText('R$ 21,29')

  await page.getByRole('button', { name: 'Compartilhar lista' }).click()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'WhatsApp' })).toHaveAttribute(
    'href',
    /Banana/,
  )
  await fotografar(page, '10_folha-compartilhar-390x844')
  await page.getByRole('dialog').getByRole('button', { name: 'Backup desta lista' }).click()
  await expect(page.getByLabel('Endereço do backup desta lista')).toHaveValue(/#/)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Ações da lista' }).click()
  await page.getByRole('button', { name: 'Excluir lista' }).click()
  const excluir = page.getByRole('dialog', { name: 'Excluir "Feira"?' })
  await fotografar(page, '11_confirmar-exclusao-390x844')
  await excluir.getByRole('button', { name: 'Excluir lista' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Minha lista')
  await page.getByRole('button', { name: 'Ações da lista' }).click()
  await expect(page.getByRole('button', { name: 'Excluir lista' })).toHaveCount(0)
})

test('lista vazia', async ({ page }) => {
  await abrirLista(page, { itens: [] })
  await expect(page.getByText('Sua lista está vazia')).toBeVisible()
  await expect(page.getByText('Adicione um item acima ou peça para a Mavi montar')).toBeVisible()
  await expect(page.getByText('0 itens')).toBeVisible()
  await expect(page.getByText(/pegos/i)).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Adicione itens para comparar' })).toBeDisabled()
  await expect(page.getByTestId('total-da-lista')).toHaveCount(0)
  await fotografar(page, '12_vazia-390x844')
})

test('todos pegos: o botão fecha a compra e desmarcar traz a comparação de volta', async ({ page }) => {
  await abrirLista(page, { itens: DOZE_ITENS.map((item) => ({ ...item, pego: true })) })
  const fechar = page.getByRole('button', { name: 'Fechar compra / Conferir no caixa' })
  await expect(fechar).toBeVisible()
  await expect(page.getByText('12 de 12 pegos')).toBeVisible()
  await expect(page.getByTestId('total-dos-pegos')).toHaveText('Pegos R$ 286,40')
  await fotografar(page, '13_todos-pegos-390x844')
  await page.getByRole('checkbox', { name: 'Desmarcar Banana 1 kg' }).click()
  await expect(page.getByRole('button', { name: /^Comparar nos/ })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Marcar Banana 1 kg como pego' }).click()
  await fechar.click()
  await expect(page.getByRole('heading', { name: /Conferir no caixa/ })).toBeVisible()
  await fotografar(page, '14_conferir-no-caixa-390x844')
  await page.getByRole('button', { name: /Voltar para a lista/ }).click()
  await expect(fechar).toBeVisible()
})

test('sem internet: tudo da lista funciona e persiste; comparar espera o sinal', async ({
  page,
  context,
}) => {
  await abrirLista(page, { fonte: 'falha' })
  await context.setOffline(true)
  await expect(page.getByText('Sem internet. A lista continua funcionando neste aparelho.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Comparar precisa de internet' })).toBeDisabled()
  await expect(page.getByText('Total estimado sem 11 itens sem preço')).toBeVisible()
  await expect(page.getByTestId('total-da-lista')).toHaveText('R$ 35,80')
  await fotografar(page, '15_sem-internet-390x844')

  await page.getByRole('checkbox', { name: 'Marcar Banana 1 kg como pego' }).click()
  await page.getByLabel('Adicionar item').fill('Sal 1 kg')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: 'Abrir edição de Arroz branco 5 kg' }).click()
  await page.getByLabel('Preço da gôndola de Arroz branco 5 kg').fill('20')
  await page.getByRole('button', { name: 'Aumentar quantidade de Arroz branco 5 kg' }).click()
  await page.getByRole('button', { name: 'Pronto' }).click()
  await expect(page.getByTestId('total-da-lista')).toHaveText('R$ 95,80')

  await context.setOffline(false)
  await expect(page.getByRole('button', { name: /^Comparar nos/ })).toBeEnabled()
  await page.reload()
  await expect(page.getByText('2 de 13 pegos')).toBeVisible()
  await expect(page.getByTestId('total-da-lista')).toHaveText('R$ 95,80')
})

test('teclado aberto editando preço: campo e Pronto acima do teclado', async ({ page }) => {
  await abrirLista(page)
  await page.getByRole('button', { name: 'Abrir edição de Papel higiênico 12 rolos' }).click()
  await page.getByLabel('Preço da gôndola de Papel higiênico 12 rolos').click()
  // Teclado simulado: a área visível encolhe para ~500px, como num Android de 844px
  await page.setViewportSize({ width: 390, height: 500 })
  await expect(page.getByRole('button', { name: 'Pronto' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByLabel('Preço da gôndola de Papel higiênico 12 rolos')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('[data-rodape-da-lista]')).toBeHidden()
  await page.keyboard.type('32,50')
  await expect(page.getByLabel('Preço da gôndola de Papel higiênico 12 rolos')).toHaveValue('R$ 32,50')
  await fotografar(page, '16_teclado-aberto-preco-390x500')
  await page.getByRole('button', { name: 'Pronto' }).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('[data-rodape-da-lista]')).toBeVisible()
})

test('filtro só pendentes: chip, saída depois de 600 ms e contadores da lista inteira', async ({ page }) => {
  await abrirLista(page)
  await page.getByRole('button', { name: 'Ações da lista' }).click()
  await page.getByRole('switch', { name: 'Apenas pendentes' }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-item-da-lista]')).toHaveCount(11)
  await fotografar(page, '17_filtro-so-pendentes-390x844')
  await page.getByRole('checkbox', { name: 'Marcar Arroz branco 5 kg como pego' }).click()
  await expect(page.locator('[data-item-da-lista="arroz"]')).toBeVisible()
  await expect(page.getByText('2 de 12 pegos')).toBeVisible()
  await expect(page.locator('[data-item-da-lista="arroz"]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Desligar o filtro Só pendentes' }).click()
  await expect(page.locator('[data-item-da-lista]')).toHaveCount(12)
})

test('nome longo ocupa duas linhas e item sem preço mostra traço', async ({ page }) => {
  const nome =
    'Biscoito recheado sabor chocolate com avelã e cobertura crocante edição especial de família 350 g'
  await abrirLista(page, {
    itens: [
      { id: 'longo', nome, quantidade: 12, setor: 'mercearia', precoGondola: 1234.56 },
      { id: 'sem', nome: 'Coisa inexistente', quantidade: 1, setor: 'geral' },
    ],
  })
  const linha = page.locator('[data-item-da-lista="longo"]')
  expect((await linha.boundingBox())!.height).toBeLessThanOrEqual(56)
  await expect(linha.locator('[data-subtotal]')).toBeInViewport({ ratio: 1 })
  await expect(linha.getByText('12 un', { exact: true })).toBeInViewport({ ratio: 1 })
  await expect(page.locator('[data-item-da-lista="sem"]').locator('[data-subtotal]')).toHaveText('—')
  await expect(page.getByText('Total estimado sem 1 item sem preço')).toBeVisible()
  await conferirSemRolagemLateral(page)
  await fotografar(page, '18_nome-longo-e-sem-preco-390x844')
})
