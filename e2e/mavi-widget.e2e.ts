import { readFileSync } from 'node:fs'
import { expect, test } from 'playwright/test'
import type { Locator, Page } from 'playwright/test'

const produtos = JSON.parse(readFileSync(new URL('../src/data/products.json', import.meta.url), 'utf8')) as {
  id: string
}[]

function botaoFlutuante(page: Page): Locator {
  return page.getByRole('button', { name: 'Abrir a Mavi para montar lista' })
}

function dialogoMavi(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Mavi, assistente de compras do Mercavel' })
}

function campoMavi(page: Page): Locator {
  return dialogoMavi(page).getByLabel('Sua lista ou pergunta para a Mavi')
}

async function caixa(alvo: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const medida = await alvo.boundingBox()
  if (!medida) throw new Error('recebeu elemento sem caixa na tela, esperava elemento visível')
  return medida
}

async function pedirArroz(page: Page): Promise<void> {
  await campoMavi(page).fill('arroz 5kg')
  await dialogoMavi(page).getByRole('button', { name: 'Enviar' }).click()
  await expect(dialogoMavi(page).getByText(/Arroz entrou\./)).toBeVisible()
}

function bolhasDoChat(page: Page, autor: 'mavi' | 'pessoa'): Locator {
  return dialogoMavi(page).locator(`[data-autor="${autor}"]`)
}

function contadorDoPainel(page: Page, n: number): Locator {
  return dialogoMavi(page).getByRole('link', { name: `Lista · ${n}`, exact: true })
}

async function abrirListaComLeite(page: Page): Promise<void> {
  await page.goto('/')
  await botaoFlutuante(page).click()
  await campoMavi(page).fill('leite')
  await dialogoMavi(page).getByRole('button', { name: 'Enviar' }).click()
  await expect(
    dialogoMavi(page).getByRole('heading', { name: 'Sua lista · 1 item', exact: true }),
  ).toBeVisible()
}

// A marca some se o navegador recarregar a página: prova que a navegação foi só no cliente.
async function marcarDocumento(page: Page): Promise<void> {
  await page.evaluate(() => document.documentElement.setAttribute('data-sem-recarga', 'sim'))
}

async function conferirSemRecarga(page: Page): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('data-sem-recarga', 'sim')
}

// Nenhum link do site leva a /mavi: o caminho sem recarga é entrar por ela, sair pelo link "Voltar"
// e usar os botões voltar e avançar do navegador.
async function irDaPaginaDaMaviParaHome(page: Page): Promise<void> {
  await page.goto('/mavi')
  await marcarDocumento(page)
  await page.getByRole('link', { name: /Voltar para o Mercavel/ }).click()
  await expect(page).toHaveURL(/:\d+\/$/)
  await expect(botaoFlutuante(page)).toBeVisible()
}

async function voltarParaPaginaDaMavi(page: Page): Promise<void> {
  await page.goBack()
  await expect(page).toHaveURL(/\/mavi$/)
  await expect(page.getByRole('main').getByLabel('Sua lista ou pergunta para a Mavi')).toBeVisible()
}

async function avancarParaHome(page: Page): Promise<void> {
  await page.goForward()
  await expect(page).toHaveURL(/:\d+\/$/)
  await expect(
    page.getByRole('heading', { name: 'Bora montar sua lista?', includeHidden: true }),
  ).toBeVisible()
  await conferirSemRecarga(page)
}

function travaDeRolagem(page: Page): Promise<string> {
  return page.evaluate(() => document.body.style.overflow)
}

async function origensDeAbertura(page: Page): Promise<unknown[]> {
  return page.evaluate(() => {
    const janela = window as Window & {
      __mercavelEventos?: { nome: string; dados?: Record<string, unknown> }[]
    }
    return (janela.__mercavelEventos ?? [])
      .filter((evento) => evento.nome === 'mavi_aberta')
      .map((evento) => evento.dados?.origem)
  })
}

test.describe('celular', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('home: o botão flutuante e o card abrem o mesmo diálogo', async ({ page }) => {
    await page.goto('/')
    await expect(botaoFlutuante(page)).toHaveCount(1)
    await expect(botaoFlutuante(page)).toHaveAttribute('aria-expanded', 'false')

    await botaoFlutuante(page).click()
    await expect(dialogoMavi(page)).toHaveCount(1)
    await expect(dialogoMavi(page)).toBeVisible()
    // no toque o foco fica no diálogo: no campo, o teclado abriria por cima das opções
    await expect(dialogoMavi(page)).toBeFocused()
    await campoMavi(page).fill('rascunho do mesmo chat')

    await dialogoMavi(page).getByRole('button', { name: 'Fechar a Mavi' }).click()
    await expect(dialogoMavi(page)).toBeHidden()
    await expect(botaoFlutuante(page)).toBeFocused()

    await page.getByRole('button', { name: 'Montar com a Mavi' }).click()
    await expect(dialogoMavi(page)).toHaveCount(1)
    await expect(campoMavi(page)).toHaveValue('rascunho do mesmo chat')
    await expect(dialogoMavi(page)).toBeFocused()
  })

  test('/lista: a conversa continua depois de fechar com Escape e reabrir', async ({ page }) => {
    await page.goto('/lista')
    await expect(botaoFlutuante(page)).toBeVisible()
    await botaoFlutuante(page).click()
    await pedirArroz(page)

    await page.keyboard.press('Escape')
    await expect(dialogoMavi(page)).toBeHidden()
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('')

    await botaoFlutuante(page).click()
    await expect(dialogoMavi(page).getByText('arroz 5kg', { exact: true }).first()).toBeVisible()
    await expect(dialogoMavi(page).getByText(/Arroz entrou\./)).toBeVisible()
  })

  test('link do painel fecha o diálogo e a conversa sobrevive à navegação', async ({ page }) => {
    await page.goto('/')
    await botaoFlutuante(page).click()
    await pedirArroz(page)
    await contadorDoPainel(page, 1).click()

    await expect(page).toHaveURL(/\/lista$/)
    await expect(dialogoMavi(page)).toBeHidden()
    await botaoFlutuante(page).click()
    await expect(dialogoMavi(page).getByText(/Arroz entrou\./)).toBeVisible()
  })

  test('a conversa continua depois de ir a outra página por link interno e voltar', async ({ page }) => {
    await page.goto('/')
    await marcarDocumento(page)
    await botaoFlutuante(page).click()
    await pedirArroz(page)
    await dialogoMavi(page).getByRole('button', { name: 'Fechar a Mavi' }).click()

    await page.getByRole('main').locator('a[href="/lista"]').first().click()
    await expect(page).toHaveURL(/\/lista$/)
    await page.locator('a[href="/"]').locator('visible=true').first().click()
    await expect(page).toHaveURL(/:\d+\/$/)
    await conferirSemRecarga(page)

    await botaoFlutuante(page).click()
    await expect(dialogoMavi(page).getByText('arroz 5kg', { exact: true }).first()).toBeVisible()
    await expect(dialogoMavi(page).getByText(/Arroz entrou\./)).toBeVisible()
  })

  test('passar por /mavi com o painel fechado não apaga a conversa', async ({ page }) => {
    await irDaPaginaDaMaviParaHome(page)
    await botaoFlutuante(page).click()
    await pedirArroz(page)
    await dialogoMavi(page).getByRole('button', { name: 'Fechar a Mavi' }).click()

    await voltarParaPaginaDaMavi(page)
    await expect(botaoFlutuante(page)).toHaveCount(0)
    await expect(dialogoMavi(page)).toBeHidden()
    await avancarParaHome(page)
    await expect(dialogoMavi(page)).toBeHidden()

    await botaoFlutuante(page).click()
    await expect(dialogoMavi(page).getByText(/Arroz entrou\./)).toBeVisible()
  })

  test('com o painel aberto, /mavi só o esconde e sair de lá o traz de volta', async ({ page }) => {
    await irDaPaginaDaMaviParaHome(page)
    await botaoFlutuante(page).click()
    await pedirArroz(page)
    expect(await travaDeRolagem(page)).toBe('hidden')

    await voltarParaPaginaDaMavi(page)
    await expect(dialogoMavi(page)).toBeHidden()
    await expect(botaoFlutuante(page)).toHaveCount(0)
    expect(await travaDeRolagem(page)).toBe('')
    // escondido, o painel não pode reagir ao Escape
    await page.keyboard.press('Escape')

    await avancarParaHome(page)
    await expect(dialogoMavi(page)).toBeVisible()
    await expect(dialogoMavi(page).getByText(/Arroz entrou\./)).toBeVisible()
    expect(await travaDeRolagem(page)).toBe('hidden')
  })

  test('item acrescentado em /mavi aparece no widget sem apagar a conversa', async ({ page }) => {
    await irDaPaginaDaMaviParaHome(page)
    await botaoFlutuante(page).click()
    await pedirArroz(page)
    await dialogoMavi(page).getByRole('button', { name: 'Fechar a Mavi' }).click()

    await voltarParaPaginaDaMavi(page)
    const pagina = page.getByRole('main')
    await expect(pagina.getByRole('link', { name: 'Lista · 1', exact: true })).toBeVisible()
    await pagina.getByLabel('Sua lista ou pergunta para a Mavi').fill('café 500g')
    await pagina.getByRole('button', { name: 'Enviar' }).click()
    await expect(pagina.getByRole('link', { name: 'Lista · 2', exact: true })).toBeVisible()

    await avancarParaHome(page)
    await botaoFlutuante(page).click()
    await expect(contadorDoPainel(page, 2)).toBeVisible()
    await expect(
      dialogoMavi(page).getByRole('heading', { name: 'Sua lista · 2 itens', exact: true }),
    ).toBeVisible()
    await expect(dialogoMavi(page).getByText(/Arroz entrou\./)).toBeVisible()
  })

  test('remover o último item em rajada esvazia o painel e não escreve no chat', async ({ page }) => {
    await abrirListaComLeite(page)
    const bolhasAntes = await bolhasDoChat(page, 'mavi').count()
    expect(bolhasAntes).toBeGreaterThan(1)

    // com 1 unidade, diminuir tira o item da lista
    const remover = dialogoMavi(page).getByRole('button', { name: /^Diminuir quantidade de / })
    await remover.click()
    for (let tentativa = 0; tentativa < 10; tentativa++) {
      // o botão some junto com o item: não achar é o esperado
      await remover.click({ timeout: 200 }).catch(() => undefined)
    }

    await expect(dialogoMavi(page).getByRole('heading', { name: /^Sua lista/ })).toHaveCount(0)
    await expect(dialogoMavi(page).getByRole('link', { name: 'Lista', exact: true })).toBeVisible()
    await expect(dialogoMavi(page).getByText('Comparar preços', { exact: true })).toHaveCount(0)
    await expect(remover).toHaveCount(0)
    await expect(bolhasDoChat(page, 'mavi').filter({ hasText: 'Sua lista está vazia' })).toHaveCount(0)
    await expect(bolhasDoChat(page, 'mavi')).toHaveCount(bolhasAntes)
  })

  test('mudar a quantidade pelo + e pelo − não escreve no chat', async ({ page }) => {
    await abrirListaComLeite(page)
    const bolhasAntes = await bolhasDoChat(page, 'mavi').count()
    const quantidade = dialogoMavi(page)
      .getByRole('group', { name: /^Quantidade de / })
      .locator('span')
    const inicial = await quantidade.innerText()

    await dialogoMavi(page)
      .getByRole('button', { name: /^Aumentar / })
      .click()
    await expect(quantidade).not.toHaveText(inicial)
    await dialogoMavi(page)
      .getByRole('button', { name: /^Diminuir / })
      .click()
    await expect(quantidade).toHaveText(inicial)
    await expect(bolhasDoChat(page, 'mavi')).toHaveCount(bolhasAntes)
  })

  test('a mesma mensagem enviada duas vezes seguidas vira um turno só', async ({ page }) => {
    await page.goto('/')
    await botaoFlutuante(page).click()
    const sugestao = dialogoMavi(page).getByRole('button', { name: 'Arroz, feijão e leite', exact: true })
    await sugestao.evaluate((botao: HTMLButtonElement) => {
      botao.click()
      botao.click()
    })
    await expect(sugestao).toHaveCount(0)
    await expect(bolhasDoChat(page, 'pessoa')).toHaveCount(1)
    await expect(bolhasDoChat(page, 'mavi')).toHaveCount(2)
  })

  test('cada abertura registra mavi_aberta uma vez, com a origem de quem abriu', async ({ page }) => {
    await page.addInitScript(() => Object.assign(window, { __mercavelEventos: [] }))
    await page.goto('/')
    await expect(botaoFlutuante(page)).toBeVisible()
    await page.getByRole('button', { name: 'Montar com a Mavi' }).click()
    await expect(dialogoMavi(page)).toBeVisible()
    expect(await origensDeAbertura(page)).toEqual(['home'])

    await dialogoMavi(page).getByRole('button', { name: 'Fechar a Mavi' }).click()
    // com o card à vista o avatar da home some (exceção de 02/01/2027, ver mavi-layout.e2e.ts)
    await page.evaluate(() => window.scrollTo(0, 0))
    await botaoFlutuante(page).click()
    await expect(dialogoMavi(page)).toBeVisible()
    expect(await origensDeAbertura(page)).toEqual(['home', 'widget'])
  })

  test('/lista: o código do chat só baixa ao abrir e, sem internet, a página continua de pé', async ({
    page,
    context,
  }) => {
    await page.goto('/lista')
    await expect(botaoFlutuante(page)).toBeVisible()
    await page.waitForLoadState('networkidle')
    await context.setOffline(true)

    await botaoFlutuante(page).click()
    await expect(dialogoMavi(page).getByText(/Não consegui abrir a Mavi/)).toBeVisible()
    await dialogoMavi(page).getByRole('button', { name: 'Fechar a Mavi' }).click()
    await expect(dialogoMavi(page)).toBeHidden()
    await expect(page.getByLabel('Adicionar item')).toBeVisible()
  })

  test('/mavi: sem botão flutuante, porque a página já tem o painel', async ({ page }) => {
    await page.goto('/mavi')
    await expect(page.getByLabel('Sua lista ou pergunta para a Mavi')).toBeVisible()
    await expect(botaoFlutuante(page)).toHaveCount(0)
  })

  for (const largura of [320, 390, 640]) {
    test(`/lista: sem botão flutuante em ${largura}px, a Mavi fica dentro da barra de adicionar`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: largura, height: 844 })
      await page.goto('/lista')
      await expect(botaoFlutuante(page)).toHaveCount(1)
      await expect(page.locator('[data-barra-de-adicionar]').getByRole('button')).toHaveCount(1)
      await expect(page.locator('[data-recolhido]')).toBeHidden()
    })
  }

  for (const largura of [768, 1024]) {
    test(`/lista: o botão flutuante fica acima da barra de fechar compra em ${largura}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: largura, height: 844 })
      await page.goto('/lista')
      const produto = page.getByLabel('Produto', { exact: true })
      await produto.fill('Aveia fictícia')
      await produto.press('Enter')
      const fecharCompra = page.getByRole('button', { name: /Fechar compra/ })
      await expect(fecharCompra).toBeVisible()

      const barra = page.locator('div.fixed.bottom-0').filter({ has: fecharCompra })
      const fab = await caixa(botaoFlutuante(page))
      expect(fab.y + fab.height).toBeLessThanOrEqual((await caixa(barra)).y)
    })
  }

  test('o aviso da comparação fica acima do botão flutuante', async ({ page }) => {
    await page.goto(`/produto/${produtos[0].id}`)
    await page.getByRole('button', { name: '+ comparar' }).first().click()
    const aviso = page.getByRole('status').filter({ hasText: 'Ver comparação' })
    await expect(aviso).toBeVisible()
    const medida = await caixa(aviso)
    expect(medida.y + medida.height).toBeLessThanOrEqual((await caixa(botaoFlutuante(page))).y)
  })
})

test.describe('computador', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('o painel abre na lateral direita com 400px e a altura da tela', async ({ page }) => {
    // sem animação: a caixa é medida já na posição final
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await botaoFlutuante(page).click()
    const painel = await caixa(dialogoMavi(page))
    expect(painel.width).toBe(400)
    expect(painel.y).toBe(0)
    expect(painel.height).toBe(900)
    // a trava de rolagem pode tirar a barra do navegador, por isso a borda é medida na tela visível
    expect(painel.x + painel.width).toBe(await page.evaluate(() => document.documentElement.clientWidth))
    await expect(dialogoMavi(page).getByRole('region', { name: 'Conversa com a Mavi' })).toBeVisible()
    await expect(campoMavi(page)).toBeFocused()

    await page.mouse.click(20, 20)
    await expect(dialogoMavi(page)).toBeHidden()
    await expect(botaoFlutuante(page)).toBeFocused()
  })
})
