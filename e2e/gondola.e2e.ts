import { readFileSync } from 'node:fs'
import { expect, test } from 'playwright/test'
import { simularFotosExternas } from './fotos-externas'

// Abaixo de 768px a lista tem tela própria (e2e/lista-mobile*.e2e.ts); aqui fica a de 768px para cima.
const produtos = JSON.parse(
  readFileSync(new URL('../src/data/products.json', import.meta.url), 'utf8'),
) as { id: string }[]

test('lista genérica + conferência Gôndola × Caixa: fluxo completo com persistência local após reload (768px)', async ({
  page,
}) => {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text())
  })

  await page.setViewportSize({ width: 768, height: 800 })

  // Confirma que /lista abre instantaneamente sem baixar a base completa de produtos
  const scripts: Promise<string>[] = []
  page.on('response', (r) => {
    if (r.request().resourceType() === 'script') scripts.push(r.text().catch(() => ''))
  })
  const marcador = produtos[produtos.length - 1].id

  await page.goto('/lista')
  await page.waitForLoadState('networkidle')
  expect((await Promise.all(scripts)).some((js) => js.includes(marcador))).toBe(false)
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // 1. Monta lista livre (Enter adiciona e mantém foco)
  const campoProduto = page.getByLabel('Produto', { exact: true })
  await campoProduto.fill('Arroz 5kg')
  await campoProduto.press('Enter')
  await expect(campoProduto).toBeFocused()

  await campoProduto.fill('Leite Integral 1L')
  await page.getByLabel('Qtd').fill('3')
  await campoProduto.press('Enter')

  await campoProduto.fill('Pão francês')
  await campoProduto.press('Enter')

  // 2. Marca itens como pegos e anota preços na gôndola
  await page.getByLabel('Marcar Arroz 5kg como pego').check()
  await page.getByLabel('Preço na gôndola de Arroz 5kg').fill('24,90')

  await page.getByLabel('Marcar Leite Integral 1L como pego').check()
  await page.getByLabel('Preço na gôndola de Leite Integral 1L').fill('4,50')

  await page.getByLabel('Marcar Pão francês como pego').check()
  await page.getByLabel('Preço na gôndola de Pão francês').fill('8,00')

  // Subtotal na barra sticky: 24,90 + 3*4,50 (13,50) + 8,00 = 46,40
  await expect(page.getByText('Itens pegos (3/3)')).toBeVisible()
  await expect(page.getByText('R$ 46,40').first()).toBeVisible()

  // 3. Conferência no caixa com divergência
  await page.getByRole('button', { name: 'Fechar compra / Conferir no caixa' }).click()
  await expect(page.getByRole('heading', { name: 'Conferir no caixa (Gôndola × Caixa)' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // Seleciona mercado (Muffato)
  await page.getByRole('button', { name: 'Muffato', exact: true }).click()

  // Marca divergência no Leite Integral (gôndola 4,50 -> caixa 5,20 = +2,10 em 3 unidades)
  const linhaLeite = page.locator('li', { hasText: 'Leite Integral 1L' })
  await linhaLeite.getByRole('button', { name: 'Deu diferente no caixa' }).click()
  await linhaLeite.locator('input[id^="caixa-preco-"]').fill('5,20')

  await expect(linhaLeite).toContainText('+R$')
  await expect(linhaLeite).toContainText('2,10')
  await expect(page.getByText('R$ 48,50')).toBeVisible()
  await expect(page.getByText('1 item divergente')).toBeVisible()

  // 4. Salva compra e valida histórico após recarregar a página
  await page.getByRole('button', { name: 'Salvar compra' }).click()
  await expect(page.getByRole('heading', { name: 'Histórico de compras neste aparelho' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Super Muffato' })).toBeVisible()
  await expect(page.getByText('1 item deu diferente no caixa')).toBeVisible()

  await page.reload()
  await page.getByRole('button', { name: /Histórico salvo \(1\)/ }).click()
  await expect(page.getByRole('heading', { name: 'Super Muffato' })).toBeVisible()
  await expect(page.getByText('R$ 46,40')).toBeVisible()
  await expect(page.getByText('R$ 48,50')).toBeVisible()

  // 5. Reusar lista zera checks e traz preço anterior como referência
  await page.getByRole('button', { name: 'Reusar lista' }).click()
  await expect(page.getByText('Última compra: R$ 24,90')).toBeVisible()
  await expect(page.getByLabel('Marcar Arroz 5kg como pego')).not.toBeChecked()

  expect(erros).toEqual([])
})

test('unificação Cesta -> Lista: botão Lista no topo, comparar item individual, contador na aba e compatibilidade /cesta', async ({
  page,
}) => {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text())
  })

  await simularFotosExternas(page)

  // 1. Home em 360px mostra botão "Lista" no topo e abre /lista em "Minha lista no mercado"
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  const botaoLista = page.locator('header').getByRole('link', { name: /^Lista( sem itens pendentes)?$/ })
  await expect(botaoLista).toBeVisible()
  await expect(botaoLista).toHaveAttribute('href', '/lista')
  await page.setViewportSize({ width: 768, height: 800 })
  await botaoLista.click()
  await expect(page).toHaveURL(/\/lista$/)
  await expect(page.getByRole('tab', { name: 'Minha lista no mercado' })).toHaveAttribute('aria-selected', 'true')
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // 2. Item na lista livre oferece atalho discreto para comparar preço individual em /busca?q=...
  const campoProduto = page.getByLabel('Produto', { exact: true })
  await campoProduto.fill('Arroz 5kg')
  await campoProduto.press('Enter')
  const linkComparar = page.getByRole('link', { name: 'Comparar preço de Arroz 5kg nos mercados' })
  await expect(linkComparar).toBeVisible()
  await expect(linkComparar).toHaveAttribute('href', '/busca?q=Arroz%205kg')
  await linkComparar.click()
  await expect(page).toHaveURL(/\/busca\?q=Arroz%205kg/)

  // 3. Adicionar produto pela busca -> entra na lista atual (contador único: arroz + este) e na comparação
  await page.getByRole('button', { name: '+ comparar' }).first().click()
  await page.locator('header').getByRole('link', { name: 'Lista · 2', exact: true }).click()
  await expect(page).toHaveURL(/\/lista$/)
  const abaComparar = page.getByRole('tab', { name: /^Comparar nos mercados/ })
  await expect(abaComparar).toHaveText('Comparar nos mercados (1)')
  await abaComparar.click()
  // A comparação recebe a lista inteira: o arroz digitado à mão entra junto do produto da busca
  await expect(abaComparar).toHaveText('Comparar nos mercados (2)')
  await expect(page).toHaveURL(/\/lista\?aba=comparar/)
  await expect(abaComparar).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('heading', { name: 'Compare sua lista nos mercados' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Total em cada supermercado' })).toBeVisible()
  await expect(page.getByRole('region', { name: /Lista otimizada/ })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // 4. Desktop (1280px): /cesta puro e /cesta?i=... redirecionam para /lista?aba=comparar sem 404
  await page.setViewportSize({ width: 1280, height: 800 })
  const resCesta = await page.goto('/cesta')
  expect(resCesta?.status()).toBe(200)
  await expect(page).toHaveURL(/\/lista\?aba=comparar/)
  await expect(page.getByRole('tab', { name: /Comparar nos mercados/ })).toHaveAttribute('aria-selected', 'true')

  const primeiroId = produtos[0].id
  const resComp = await page.goto(`/cesta?i=${encodeURIComponent(`${primeiroId}:2`)}`)
  expect(resComp?.status()).toBe(200)
  await expect(page).toHaveURL(/\/lista\?.*aba=comparar/)
  await expect(page.getByRole('tab', { name: 'Comparar nos mercados (2)' })).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('heading', { name: 'Total em cada supermercado' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  expect(erros).toEqual([])
})

test('categorias automáticas, unidades (fardo/kg/L), persistência, atalho Comparar preço e Gôndola × Caixa (768px e 1280px)', async ({
  page,
}) => {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text())
  })

  await page.setViewportSize({ width: 768, height: 800 })
  await page.goto('/lista')
  await page.waitForLoadState('networkidle')

  const campoProduto = page.getByLabel('Produto', { exact: true })
  const campoQtd = page.getByLabel('Qtd', { exact: true })
  const selectUnidade = page.getByLabel('Unidade', { exact: true })
  const selectCategoria = page.getByLabel('Categoria', { exact: true })
  const campoPreco = page.getByLabel('Preço (opc.)', { exact: true })

  // Auto-sugestão suave: digitar "Fardo de água" sugere fardo e categoria Auto: Bebidas
  await campoProduto.fill('Fardo de água')
  await expect(selectUnidade).toHaveValue('fardo')
  await expect(selectCategoria.locator('option[value="auto"]')).toHaveText('Auto: Bebidas')

  // Escolha manual respeitada ao mudar o texto
  await campoProduto.fill('Água mineral')
  await selectUnidade.selectOption('fardo')
  await campoQtd.fill('2')
  await campoPreco.fill('15,00')
  await campoProduto.press('Enter')

  // 1,5 kg de Picanha -> Açougue e Peixaria
  await campoProduto.fill('Picanha')
  await expect(selectCategoria.locator('option[value="auto"]')).toHaveText('Auto: Açougue e Peixaria')
  await campoQtd.fill('1,5')
  await selectUnidade.selectOption('kg')
  await campoPreco.fill('60,00')
  await campoProduto.press('Enter')

  // 2 L de Leite -> Frios e Laticínios
  await campoProduto.fill('Leite')
  await expect(selectCategoria.locator('option[value="auto"]')).toHaveText('Auto: Frios e Laticínios')
  await campoQtd.fill('2')
  await selectUnidade.selectOption('L')
  await campoPreco.fill('5,00')
  await campoProduto.press('Enter')

  // Agrupamento por categoria na ordem natural dos corredores + contagem
  const titulosCategoria = await page.locator('h2[id^="setor-"] > span:first-child').allTextContents()
  expect(titulosCategoria).toEqual(['Açougue e Peixaria', 'Frios e Laticínios', 'Bebidas'])
  await expect(page.locator('#setor-bebidas')).toContainText('Bebidas')
  await expect(page.locator('#setor-bebidas')).toContainText('1 item')
  await expect(page.getByText('2 fardos').first()).toBeVisible()
  await expect(page.getByText('1,5 kg').first()).toBeVisible()
  await expect(page.getByText('2 L').first()).toBeVisible()

  // Atalho Comparar preço visível dentro do card
  await expect(page.getByRole('link', { name: 'Comparar preço de Água mineral nos mercados' })).toHaveAttribute(
    'href',
    '/busca?q=%C3%81gua%20mineral',
  )

  // Alterna visualização Por categoria / Ordem de adição e volta para Por categoria
  await page.getByRole('button', { name: 'Por categoria' }).click()
  await expect(page.getByRole('button', { name: 'Ordem de adição' })).toBeVisible()
  await page.getByRole('button', { name: 'Ordem de adição' }).click()
  await expect(page.getByRole('button', { name: 'Por categoria' })).toBeVisible()

  // Recarrega e confirma persistência de categorias, quantidades decimais e unidades
  await page.reload()
  await page.waitForLoadState('networkidle')
  await expect(page.getByText('2 fardos').first()).toBeVisible()
  await expect(page.getByText('1,5 kg').first()).toBeVisible()
  await expect(page.getByText('2 L').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // Conferência Gôndola × Caixa exibindo unidades (2 fardos × R$ 15,00 = R$ 30,00)
  await page.getByRole('button', { name: 'Fechar compra / Conferir no caixa' }).click()
  await expect(page.getByText('2 fardos · Água mineral')).toBeVisible()
  await expect(page.getByText(/2 fardos × R\$\s*15,00 = R\$\s*30,00/)).toBeVisible()
  await expect(page.getByText('1,5 kg · Picanha')).toBeVisible()
  await expect(page.getByText(/1,5 kg × R\$\s*60,00 = R\$\s*90,00/)).toBeVisible()
  await expect(page.getByText('2 L · Leite')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // Desktop 1280px sem overflow
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.getByRole('button', { name: '← Voltar para a lista' }).click()
  await expect(page.getByText('2 fardos').first()).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  expect(erros).toEqual([])
})

test('continuidade da lista na home (zero deslocamento em 360px) e backup/importação por link no fragmento', async ({
  page,
  browser,
}) => {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text())
  })

  await page.setViewportSize({ width: 360, height: 800 })

  await simularFotosExternas(page)

  // 1. Sem lista: home não mostra "Continuar lista" e guarda a posição Y do campo de busca
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  const buscaBoxAntes = await page.locator('input[type="search"]').first().boundingBox()
  expect(buscaBoxAntes).not.toBeNull()
  await expect(page.getByRole('link', { name: /Continuar lista/ })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // 2. Cria itens em /lista (1 pego, 2 pendentes) + testa backup com telemetria sem conteúdo
  await page.setViewportSize({ width: 768, height: 800 })
  await page.goto('/lista')
  await page.evaluate(() => {
    ;(window as unknown as { __mercavelEventos: unknown[] }).__mercavelEventos = []
  })

  const campoProduto = page.getByLabel('Produto', { exact: true })
  await campoProduto.fill('Água mineral')
  await page.getByLabel('Qtd', { exact: true }).fill('2')
  await page.getByLabel('Unidade', { exact: true }).selectOption('fardo')
  await campoProduto.press('Enter')

  await campoProduto.fill('Picanha')
  await page.getByLabel('Qtd', { exact: true }).fill('1,5')
  await page.getByLabel('Unidade', { exact: true }).selectOption('kg')
  await campoProduto.press('Enter')

  await campoProduto.fill('Leite')
  await campoProduto.press('Enter')
  await page.getByLabel('Marcar Leite como pego').check()

  // 3. Volta na home: mostra "Continuar lista: 2 pendentes", sem nome de item e sem empurrar a busca
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('link', { name: 'Continuar lista com 2 itens pendentes', exact: true })).toBeVisible()
  const textoHero = await page.locator('main section').first().innerText()
  expect(textoHero).not.toContain('Água mineral')
  expect(textoHero).not.toContain('Picanha')
  const buscaBoxDepois = await page.locator('input[type="search"]').first().boundingBox()
  expect(Math.abs((buscaBoxDepois?.y ?? 0) - (buscaBoxAntes?.y ?? 0))).toBeLessThanOrEqual(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  // 4. Gera backup desta lista em /lista e verifica aviso + link no fragmento + evento sem conteúdo
  await page.setViewportSize({ width: 768, height: 800 })
  await page.getByRole('link', { name: /Continuar lista: 2 pendentes/ }).click()
  await expect(page).toHaveURL(/\/lista$/)
  await page.evaluate(() => {
    ;(window as unknown as { __mercavelEventos: unknown[] }).__mercavelEventos = []
  })
  await page.getByRole('button', { name: 'Backup desta lista' }).click()
  await expect(page.getByText(/quem tiver este link consegue ver os itens desta lista/i)).toBeVisible()
  const linkBackup = await page.getByLabel('Endereço do backup desta lista').inputValue()
  expect(linkBackup).toContain('#backup-lista=v1.')

  const eventosGeracao = await page.evaluate(
    () => (window as unknown as { __mercavelEventos: { nome: string; dados?: unknown }[] }).__mercavelEventos,
  )
  expect(eventosGeracao.map((e) => e.nome)).toContain('backup_lista_gerado')
  expect(JSON.stringify(eventosGeracao)).not.toContain('Água mineral')
  expect(JSON.stringify(eventosGeracao)).not.toContain('Picanha')
  expect(JSON.stringify(eventosGeracao)).not.toContain('#backup-lista=')

  // 5. Abre o link em outro perfil limpo: prévia antes de salvar, importa como nova lista e limpa hash
  const outroContexto = await browser.newContext({ viewport: { width: 768, height: 800 } })
  const outraPagina = await outroContexto.newPage()
  await outraPagina.addInitScript(() => {
    ;(window as unknown as { __mercavelEventos: unknown[] }).__mercavelEventos = []
  })
  const urlObj = new URL(linkBackup)
  await outraPagina.goto(`/lista${urlObj.hash}`)
  await expect(outraPagina.getByRole('region', { name: 'Prévia do backup da lista' })).toBeVisible()
  await expect(outraPagina.getByText('3 itens')).toBeVisible()
  await expect(outraPagina.getByRole('button', { name: 'Importar como nova lista' })).toBeVisible()
  await expect(outraPagina.getByRole('button', { name: 'Cancelar' })).toBeVisible()
  await outraPagina.getByRole('button', { name: 'Importar como nova lista' }).click()

  // Hash some da URL e reload não importa de novo
  await expect(outraPagina).toHaveURL(/\/lista$/)
  await expect(outraPagina.getByText('2 fardos').first()).toBeVisible()
  await expect(outraPagina.getByText('1,5 kg').first()).toBeVisible()
  await expect(outraPagina.getByLabel('Marcar Leite como pego')).toBeChecked()

  await outraPagina.reload()
  await expect(outraPagina.getByRole('region', { name: 'Prévia do backup da lista' })).toHaveCount(0)

  // 6. Link adulterado/truncado mostra erro claro e preserva listas existentes
  await outraPagina.goto(`/lista${urlObj.hash.slice(0, -5)}`)
  const alertaBackup = outraPagina.getByRole('alert').filter({ hasText: 'Não foi possível abrir o link' })
  await expect(alertaBackup).toContainText(/cortado ou alterado|incompleto/i)
  await alertaBackup.getByRole('button', { name: 'Fechar' }).click()
  await expect(outraPagina).toHaveURL(/\/lista$/)
  await expect(outraPagina.getByText('2 fardos').first()).toBeVisible()

  await outroContexto.close()
  expect(erros).toEqual([])
})
