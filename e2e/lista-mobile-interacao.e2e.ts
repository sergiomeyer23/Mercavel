import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'
import { DOZE_ITENS, itensEmQuantidade, semearLista, simularMavi } from './apoio-lista-mobile'
import type { OpcoesDoCenario } from './apoio-lista-mobile'

const PASTA = process.env.LISTA_SCREENSHOTS_DIR ?? join('playwright-report', 'lista-mobile')

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

const CAFE = 'Café em pó 500 g'
const linhaDo = (page: Page, nome: string) => page.getByRole('button', { name: `Abrir edição de ${nome}` })
const totalDa = (page: Page) => page.getByTestId('total-da-lista')

async function abrirLista(page: Page, opcoes: OpcoesDoCenario = {}): Promise<void> {
  await semearLista(page, opcoes)
  await page.goto('/lista')
  await expect(page.locator('[data-lista-mobile]')).toBeVisible()
}

test('marcar atualiza progresso e pegos na hora e persiste', async ({ page }) => {
  await abrirLista(page)
  await expect(totalDa(page)).toHaveText('R$ 286,40')
  await page.getByRole('checkbox', { name: `Marcar ${CAFE} como pego` }).click()
  await expect(page.getByRole('checkbox', { name: `Desmarcar ${CAFE}` })).toBeChecked()
  await expect(page.getByText('2 de 12 pegos')).toBeVisible()
  await expect(page.getByTestId('total-dos-pegos')).toHaveText('Pegos R$ 63,75')
  await page.reload()
  await expect(page.getByText('2 de 12 pegos')).toBeVisible()
})

test('quantidade: mínimo 1, decimal só em unidade fracionável, total na hora', async ({ page }) => {
  await abrirLista(page)
  await linhaDo(page, CAFE).click()
  const menos = page.getByRole('button', { name: `Diminuir quantidade de ${CAFE}` })
  await menos.click()
  await expect(menos).toBeDisabled()
  await expect(totalDa(page)).toHaveText('R$ 268,50')
  const campo = page.getByLabel('Quantidade', { exact: true })
  await campo.fill('1,5')
  await expect(campo).toHaveAttribute('aria-invalid', 'true')
  await campo.blur()
  await expect(campo).toHaveValue('1 un')
  await page.getByLabel(`Unidade de ${CAFE}`).selectOption('kg')
  await campo.fill('1,5')
  await expect(page.locator('[data-subtotal-do-editor]')).toHaveText('R$ 26,85')
})

test('preço: inválido não salva, vazio volta ao estimado, alternar não muda o subtotal', async ({ page }) => {
  await abrirLista(page)
  await linhaDo(page, CAFE).click()
  const preco = page.getByLabel(`Preço da gôndola de ${CAFE}`)
  const subtotal = page.locator('[data-subtotal-do-editor]')
  await expect(preco).toHaveAttribute('inputmode', 'decimal')
  await page.getByRole('button', { name: 'Preço por un. Trocar para total do item' }).click()
  await expect(preco).toHaveValue('R$ 35,80')
  await expect(subtotal).toHaveText('R$ 35,80')
  await page.getByRole('button', { name: 'Preço total do item. Trocar para por un' }).click()
  await expect(preco).toHaveValue('R$ 17,90')
  await preco.fill('abc')
  await expect(preco).toHaveAttribute('aria-invalid', 'true')
  await expect(subtotal).toHaveText('R$ 35,80')
  await preco.fill('')
  await expect(subtotal).toHaveText('≈ R$ 33,00')
  await expect(page.locator('[data-fonte-da-estimativa]')).toContainText('no Atacadão')
  await expect(page.locator('[data-fonte-da-estimativa]')).toContainText('01/01/2027')
  await preco.fill('20')
  await page.getByRole('button', { name: 'Pronto' }).click()
  await expect(linhaDo(page, CAFE)).toBeFocused()
  await page.reload()
  await expect(linhaDo(page, CAFE)).toContainText('R$ 40,00')
})

test('abrir outro fecha o anterior; nome edita no lugar; Esc devolve o foco', async ({ page }) => {
  await abrirLista(page)
  await linhaDo(page, CAFE).click()
  await page.getByRole('button', { name: `Editar nome de ${CAFE}` }).click()
  await page.getByLabel(`Nome de ${CAFE}`).fill('Café moído 500 g')
  await page.keyboard.press('Enter')
  await expect(page.getByLabel('Preço da gôndola de Café moído 500 g')).toHaveValue('R$ 17,90')
  await linhaDo(page, 'Açúcar 1 kg').click()
  await expect(page.locator('[data-editor-do-item]')).toHaveCount(1)
  await expect(linhaDo(page, 'Café moído 500 g')).toHaveAttribute('aria-expanded', 'false')
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-editor-do-item]')).toHaveCount(0)
  await expect(linhaDo(page, 'Açúcar 1 kg')).toBeFocused()
})

test('remover oferece desfazer, que devolve item, quantidade e preço no lugar', async ({ page }) => {
  await abrirLista(page)
  await linhaDo(page, CAFE).click()
  await page.getByRole('button', { name: `Remover ${CAFE}` }).click()
  await expect(page.getByText('11 itens', { exact: true })).toBeVisible()
  await expect(totalDa(page)).toHaveText('R$ 250,60')
  await page.screenshot({ path: join(PASTA, '19_remover-desfazer-390x844.png'), animations: 'disabled' })
  await page.getByRole('button', { name: 'Desfazer' }).click()
  await expect(totalDa(page)).toHaveText('R$ 286,40')
  await expect(page.getByRole('list', { name: 'Mercearia' }).getByRole('listitem').nth(2)).toContainText(
    'Café em pó',
  )
})

test('adicionar: sequência, sugestão com categoria e repetido somando', async ({ page }) => {
  await abrirLista(page, { itens: DOZE_ITENS.filter((item) => item.id !== 'macarrao') })
  const campo = page.getByLabel('Adicionar item')
  await campo.fill('Coisa de casa')
  await campo.press('Enter')
  await expect(campo).toBeFocused()
  await expect(campo).toHaveValue('')
  await expect(page.getByText('12 itens', { exact: true })).toBeVisible()
  await campo.fill('banana 1kg')
  await campo.press('Enter')
  await expect(page.getByText('Já estava na lista. Quantidade atualizada.')).toBeVisible()
  await expect(page.getByText('12 itens', { exact: true })).toBeVisible()
  await expect(page.locator('[data-item-da-lista="banana"]')).toContainText('3 un')
  await campo.fill('macarrão')
  await page
    .getByRole('list', { name: 'Sugestões' })
    .getByRole('button', { name: /^Macarrão/ })
    .click()
  await expect(page.getByRole('list', { name: /Mercearia/i })).toContainText('Macarrão 500 g')
})

test('comparar preço e voltar: mesma lista, rolagem e item aberto', async ({ page }) => {
  await abrirLista(page, { itens: itensEmQuantidade(30) })
  await linhaDo(page, 'Papel higiênico 12 rolos').click()
  const antes = await page.evaluate(() => window.scrollY)
  await page.getByRole('link', { name: 'Comparar preço de Papel higiênico 12 rolos' }).click()
  await expect(page).toHaveURL(/\/busca\?q=/)
  await page.goBack()
  await expect(page.getByLabel('Preço da gôndola de Papel higiênico 12 rolos')).toBeVisible()
  await expect
    .poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - antes))
    .toBeLessThanOrEqual(4)
})

test('comparar nos mercados leva a lista manual inteira e diz o que ficou de fora', async ({ page }) => {
  await abrirLista(page, {
    fonte: 'real',
    itens: [
      { id: 'a', nome: 'Arroz 5 kg', quantidade: 2, setor: 'mercearia' },
      { id: 'b', nome: 'Café 500 g', quantidade: 1, setor: 'mercearia', pego: true },
      { id: 'c', nome: 'Coisa inexistente', quantidade: 1, setor: 'geral' },
    ],
  })
  await page.getByRole('button', { name: /^Comparar nos \d+ mercados/ }).click()
  await expect(page.locator('[data-aviso-da-ponte]')).toContainText('Coisa inexistente')
  const cesta = await page.evaluate(() => JSON.parse(localStorage.getItem('cesta') ?? '[]'))
  expect(cesta.map((item: { qtd: number }) => item.qtd)).toEqual([2, 1])
  await page.screenshot({ path: join(PASTA, '22_comparar-lista-manual-390x844.png') })
  await page.getByRole('button', { name: 'Voltar para minha lista' }).click()
  await expect(page.getByText('3 itens', { exact: true })).toBeVisible()
})

test('Mavi sobre a lista: item entra na lista exibida e fechar mantém a rolagem', async ({ page }) => {
  await simularMavi(page)
  await abrirLista(page, { itens: itensEmQuantidade(30) })
  await page.evaluate(() => window.scrollTo(0, 400))
  const avatar = page.getByRole('button', { name: 'Abrir a Mavi para montar lista' })
  await avatar.click()
  const painel = page.getByRole('dialog', { name: /Mavi/ })
  await painel.getByLabel('Sua lista ou pergunta para a Mavi').fill('detergente')
  await page.keyboard.press('Enter')
  await expect(painel.getByText('Detergente entrou.')).toBeVisible()
  await page.screenshot({ path: join(PASTA, '23_mavi-sobre-a-lista-390x844.png'), animations: 'disabled' })
  await painel.getByRole('button', { name: 'Fechar a Mavi' }).click()
  await expect(page).toHaveURL(/\/lista$/)
  await expect(avatar).toBeFocused()
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - 400)).toBeLessThanOrEqual(2)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Minha lista')
  await expect(page.getByText('31 itens', { exact: true })).toBeAttached()
  await expect(page.getByRole('list', { name: 'Limpeza' })).toContainText('Detergente')
})

test('caixa, histórico e reuso saem da folha de ações; sem baixar a base de produtos', async ({ page }) => {
  const erros: string[] = []
  page.on('pageerror', (erro) => erros.push(erro.message))
  const scripts: Promise<string>[] = []
  page.on('response', (r) => {
    if (r.request().resourceType() === 'script') scripts.push(r.text().catch(() => ''))
  })
  await abrirLista(page)
  await expect(totalDa(page)).toHaveText('R$ 286,40')
  await page.waitForLoadState('networkidle')
  const produtos = JSON.parse(readFileSync(new URL('../src/data/products.json', import.meta.url), 'utf8'))
  const marcador: string = produtos.at(-1).id
  expect((await Promise.all(scripts)).some((texto) => texto.includes(marcador))).toBe(false)

  await page.getByRole('checkbox', { name: `Marcar ${CAFE} como pego` }).click()
  await page.getByRole('button', { name: 'Ações da lista' }).click()
  await page.getByRole('button', { name: 'Fechar compra e conferir no caixa' }).click()
  await page.getByRole('button', { name: 'Atacadão', exact: true }).click()
  await page.getByRole('button', { name: 'Salvar compra' }).click()
  await expect(page.getByRole('heading', { name: 'Histórico de compras neste aparelho' })).toBeVisible()
  await page.getByRole('button', { name: 'Reusar lista' }).click()
  await expect(page.getByText('0 de 2 pegos')).toBeVisible()
  await linhaDo(page, CAFE).click()
  await expect(page.getByText('Última compra: R$ 17,90')).toBeVisible()
  await expect(page.getByLabel(`Preço da gôndola de ${CAFE}`)).toHaveAttribute('placeholder', 'R$ 0,00')
  await page.screenshot({
    path: join(PASTA, '24_item-estimado-com-fonte-390x844.png'),
    animations: 'disabled',
  })

  await page.getByRole('button', { name: 'Ações da lista' }).click()
  await page.getByRole('switch', { name: 'Ordem de adição' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('list', { name: 'Itens na ordem de adição' })).toBeVisible()
  expect(erros).toEqual([])
})

test('link de backup aberto no celular mostra a prévia e cria outra lista', async ({ page }) => {
  await abrirLista(page)
  await page.getByRole('button', { name: 'Ações da lista' }).click()
  await page.getByRole('button', { name: 'Backup desta lista' }).click()
  const link = await page.getByLabel('Endereço do backup desta lista').inputValue()
  await page.goto('/')
  await page.goto(`/lista${new URL(link).hash}`)
  await expect(page.getByRole('region', { name: 'Prévia do backup da lista' })).toBeVisible()
  await page.getByRole('button', { name: 'Importar como nova lista' }).click()
  await expect(page.getByText(/importada como nova lista \(12 itens\)/)).toBeVisible()
  await page.getByRole('button', { name: 'Trocar de lista' }).click()
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(2)
})

test('50 itens: rolar e abrir item sem travar nem saltar', async ({ page }) => {
  await abrirLista(page, { itens: itensEmQuantidade(50), fonte: 'real' })
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(1500)
  const medida = await page.evaluate(async () => {
    const proximoQuadro = () => new Promise<number>((ok) => requestAnimationFrame(ok))
    const quadros: number[] = []
    let anterior = await proximoQuadro()
    for (let y = 0; y < 1500; y += 25) {
      window.scrollTo(0, y)
      const agora = await proximoQuadro()
      quadros.push(agora - anterior)
      anterior = agora
    }
    window.scrollTo(0, 0)
    await proximoQuadro()
    const [acima, linha] = document.querySelectorAll<HTMLElement>('[id^="linha-da-lista-"]')
    const topo = acima.getBoundingClientRect().top
    const inicio = performance.now()
    linha.click()
    await proximoQuadro()
    await proximoQuadro()
    const abrir = performance.now() - inicio
    const salto = Math.abs(acima.getBoundingClientRect().top - topo)
    quadros.sort((a, b) => a - b)
    return {
      mediana: quadros[Math.floor(quadros.length / 2)],
      p95: quadros[Math.floor(quadros.length * 0.95)],
      pior: quadros.at(-1)!,
      abrir,
      salto,
    }
  })
  console.log('L40 50 itens:', JSON.stringify(medida))
  // Mediana: o p95 só vale com a máquina livre (--workers=1), e vai no log acima.
  expect(medida.mediana).toBeLessThan(50)
  expect(medida.abrir).toBeLessThan(200)
  expect(medida.salto).toBeLessThanOrEqual(1)
})
