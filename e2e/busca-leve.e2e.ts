import { readFileSync } from 'node:fs'
import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'

interface Preco {
  p: string
  m: string
  v: number
  a: 0 | 1
  vc?: number
  cl?: string
  cc?: string
  cf?: string
  d?: string
}

const lerJson = <T>(arquivo: string): T =>
  JSON.parse(readFileSync(new URL(`../src/data/${arquivo}`, import.meta.url), 'utf8'))
const precos = lerJson<Preco[]>('prices.json').filter((p) => p.a === 1)
const produtos = lerJson<{ id: string; n: string }[]>('products.json')
const coletas = lerJson<Record<string, string>>('coletas.json')
const nomes = new Map(produtos.map((p) => [p.id, p.n]))
const marcadorBaseCompleta = produtos[produtos.length - 1].id
const eanMarcador = Object.values(lerJson<Record<string, string>>('ean-produtos.json'))[0]
const brl = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function monitorarRede(page: Page) {
  const indiceReqs: string[] = []
  const scripts: Promise<string>[] = []
  page.on('request', (req) => {
    if (req.url().includes('/dados/busca-indice.json')) indiceReqs.push(req.url())
  })
  page.on('response', (res) => {
    if (res.request().resourceType() === 'script') {
      scripts.push(res.text().catch(() => ''))
    }
  })
  return {
    indiceReqs,
    baixouBaseCompleta: async () => (await Promise.all(scripts)).some((js) => js.includes(marcadorBaseCompleta)),
    baixouEan: async () => (await Promise.all(scripts)).some((js) => js.includes(eanMarcador)),
  }
}

let erros: string[] = []
test.beforeEach(({ page }) => {
  erros = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource: the server responded with a status of 500/.test(m.text())) {
      erros.push(m.text())
    }
  })
})
test.afterEach(() => {
  expect(erros).toEqual([])
})

test('home não baixa índice nem base completa; foco na busca baixa só o índice; adicionar item não baixa base', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  const rede = monitorarRede(page)

  await page.goto('/', { waitUntil: 'networkidle' })
  // Mesmo em 1280px (onde o input recebe foco automático), a abertura não pode baixar o índice nem bases
  expect(rede.indiceReqs).toHaveLength(0)
  expect(await rede.baixouBaseCompleta()).toBe(false)
  expect(await rede.baixouEan()).toBe(false)

  // Toque/clique manual no campo de busca baixa só o índice
  const campo = page.getByRole('searchbox', { name: /Buscar produto/i })
  await campo.click()
  await expect.poll(() => rede.indiceReqs.length).toBe(1)
  expect(await rede.baixouBaseCompleta()).toBe(false)
  expect(await rede.baixouEan()).toBe(false)

  // Buscar e adicionar item a partir do resultado não baixa a base completa
  await campo.fill('arroz')
  await page.getByRole('button', { name: 'Comparar', exact: true }).click()
  await expect(page).toHaveURL(/\/busca\?q=arroz/)
  await expect(page.locator('[data-produto-id]').first()).toBeVisible()
  await expect(page.locator('[data-base-gerado-em]')).toBeVisible()

  await page.getByRole('button', { name: '+ comparar' }).first().click()
  await expect(page.getByRole('status').filter({ hasText: 'Adicionado para comparar' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(await rede.baixouBaseCompleta()).toBe(false)
  expect(await rede.baixouEan()).toBe(false)

  // Navegar para /lista (aba padrão) ainda não baixa base completa; só ao clicar em Comparar nos mercados
  await page.goto('/lista', { waitUntil: 'networkidle' })
  expect(await rede.baixouBaseCompleta()).toBe(false)
  await page.getByRole('tab', { name: /Comparar nos mercados/i }).click()
  await expect(page.getByRole('heading', { name: 'Compare sua lista nos mercados' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(await rede.baixouBaseCompleta()).toBe(true)
})

test('busca sem resultado oferece adicionar como item livre na lista sem baixar a base completa', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  const rede = monitorarRede(page)
  const termo = 'Pão de queijo artesanal 400g'

  await page.goto(`/busca?q=${encodeURIComponent(termo)}`)
  await expect(page.getByText('Nenhum produto de supermercado com esse nome.')).toBeVisible()
  const btnLivre = page.getByRole('button', { name: new RegExp(`Adicionar.*${termo}.*lista do mercado`, 'i') })
  await expect(btnLivre).toBeVisible()
  await btnLivre.click()

  await expect(page.getByRole('status')).toContainText(termo)
  expect(await rede.baixouBaseCompleta()).toBe(false)

  // Confere que o item entrou de fato na lista local-first
  await page.getByRole('link', { name: 'Abrir lista' }).click()
  await expect(page).toHaveURL(/\/lista/)
  await expect(page.getByText(termo)).toBeVisible()
  expect(await rede.baixouBaseCompleta()).toBe(false)

  // Sem estouro horizontal em 360px
  const estouro = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
  expect(estouro).toBe(false)
})

test('índice indisponível ou corrompido mostra tentar de novo sem baixar a base completa', async ({ page }) => {
  const rede = monitorarRede(page)
  let modoFalha: '500' | 'corrompido' | 'ok' = '500'

  await page.route('**/dados/busca-indice.json', async (route) => {
    if (modoFalha === '500') {
      await route.fulfill({ status: 500, contentType: 'text/plain', body: 'erro simulado' })
      return
    }
    if (modoFalha === 'corrompido') {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '{"v":1,"itens":"quebrado"}' })
      return
    }
    await route.continue()
  })

  await page.goto('/busca?q=arroz')
  const alerta = page.getByRole('region', { name: 'Supermercados' }).getByRole('alert')
  await expect(alerta).toContainText('Não deu pra carregar o índice de busca')
  expect(await rede.baixouBaseCompleta()).toBe(false)

  // Agora testa corrompido ao tentar de novo
  modoFalha = 'corrompido'
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(alerta).toContainText('Não deu pra carregar o índice de busca')
  expect(await rede.baixouBaseCompleta()).toBe(false)

  // Agora libera e confirma recuperação sem reload
  modoFalha = 'ok'
  await page.getByRole('button', { name: 'Tentar de novo' }).click()
  await expect(page.locator('[data-produto-id]').first()).toBeVisible()
  expect(await rede.baixouBaseCompleta()).toBe(false)
})

test('índice em cache mostra data da base e revalida na visita seguinte', async ({ page }) => {
  // Visita 1: popula CacheStorage com a base real
  await page.goto('/busca?q=arroz')
  const baseEl = page.locator('[data-base-gerado-em]')
  await expect(baseEl).toBeVisible()
  const dataOriginal = await baseEl.getAttribute('data-base-gerado-em')
  expect(dataOriginal).toBeTruthy()

  // Visita 2: intercepta a revalidação na rede com um geradoEm mais novo (2026-12-27)
  const indiceReal = JSON.parse(
    readFileSync(new URL('../public/dados/busca-indice.json', import.meta.url), 'utf8'),
  )
  const novaDataIso = '2026-12-27T09:15:00.000Z'
  let revalidou = false

  await page.route('**/dados/busca-indice.json', async (route) => {
    revalidou = true
    await new Promise((r) => setTimeout(r, 250))
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ...indiceReal, geradoEm: novaDataIso }),
    })
  })

  await page.reload()
  // Após a revalidação terminar, a data da base exibida muda para 27/12/2026
  await expect.poll(() => revalidou).toBe(true)
  await expect(baseEl).toHaveAttribute('data-base-gerado-em', novaDataIso)
  await expect(baseEl).toContainText('27/12/2026')
})

test('data do card corresponde ao mercado do preço exibido ao alternar o filtro de clube', async ({ page }) => {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
  const valido = (p: Preco) => !!p.vc && (!p.cf || p.cf >= hoje)
  const porProduto = new Map<string, Preco[]>()
  for (const p of precos) porProduto.set(p.p, [...(porProduto.get(p.p) ?? []), p])

  // Procura produto em que o clube vence um mercado diferente (idealmente com data distinta)
  const caso = [...porProduto.values()]
    .flatMap((lista) => {
      const clubes = lista.filter(valido).sort((a, b) => a.vc! - b.vc!)
      const normais = [...lista].sort((a, b) => a.v - b.v)
      if (!clubes[0] || !normais[0] || clubes[0].vc! >= normais[0].v || clubes[0].m === normais[0].m) return []
      return [{ clube: clubes[0], normal: normais[0] }]
    })
    .sort((a, b) => {
      const da = (a.clube.d ?? coletas[a.clube.m]).slice(0, 10) !== (a.normal.d ?? coletas[a.normal.m]).slice(0, 10)
      const db = (b.clube.d ?? coletas[b.clube.m]).slice(0, 10) !== (b.normal.d ?? coletas[b.normal.m]).slice(0, 10)
      return Number(db) - Number(da)
    })[0]

  test.skip(!caso, 'nenhum produto na base onde clube vence outro mercado')
  const { clube, normal } = caso!
  const dataClube = (clube.d ?? coletas[clube.m]).slice(0, 10)
  const dataNormal = (normal.d ?? coletas[normal.m]).slice(0, 10)

  await page.goto(`/busca?q=${encodeURIComponent(nomes.get(clube.p)!)}`)
  const card = page.locator(`[data-produto-id="${clube.p}"]`)
  await expect(card).toBeVisible()
  await expect(card).toContainText(brl(clube.vc!))
  await expect(card).toContainText(clube.cl!)
  await expect(card).toHaveAttribute('data-coleta', dataClube)

  await page.getByRole('button', { name: 'ignorar preços de clube' }).click()
  await expect(card).toContainText(brl(normal.v))
  await expect(card).toHaveAttribute('data-coleta', dataNormal)
})
