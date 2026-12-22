import { readFileSync } from 'node:fs'
import { expect, test } from 'playwright/test'

interface Preco {
  p: string
  m: string
  v: number
  a: 0 | 1
  vc?: number
  cl?: string
  cf?: string
}
const lerJson = <T>(arquivo: string): T =>
  JSON.parse(readFileSync(new URL(`../src/data/${arquivo}`, import.meta.url), 'utf8'))
const precos = lerJson<Preco[]>('prices.json').filter((p) => p.a === 1)
const nomes = new Map(lerJson<{ id: string; n: string }[]>('products.json').map((p) => [p.id, p.n]))
const brl = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// produto real em que o clube muda quem é o mais barato: o caso em que esconder o clube engana
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const valido = (p: Preco) => !!p.vc && (!p.cf || p.cf >= hoje)
const porProduto = new Map<string, Preco[]>()
for (const p of precos) porProduto.set(p.p, [...(porProduto.get(p.p) ?? []), p])
const casos = [...porProduto.values()].flatMap((lista) => {
  const doClube = lista.filter(valido)
  if (doClube.length !== 1) return []
  const clube = doClube[0]
  const outros = lista.filter((p) => p !== clube).sort((a, b) => a.v - b.v)
  return outros[0] && clube.vc! < outros[0].v && outros[0].v < clube.v ? [{ clube, outros }] : []
})

let erros: string[] = []
test.beforeEach(({ page }) => {
  erros = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') erros.push(m.text())
  })
  // a fonte pode ficar um dia sem oferta: sem preço de clube na base não há o que conferir
  test.skip(casos.length === 0, 'nenhum produto da base com preço de clube válido que mude o mais barato')
})
test.afterEach(() => {
  expect(erros).toEqual([])
})

test('página do produto: preço de clube com selo, preço sem clube e o filtro muda a ordem', async ({
  page,
}) => {
  const { clube, outros } = casos[0]
  await page.goto(`/produto/${clube.p}`)
  const linhas = page
    .locator('table')
    .filter({ has: page.getByRole('columnheader', { name: 'fonte' }) })
    .locator('tbody tr')
  await expect(linhas).toHaveCount(outros.length + 1)
  await expect(linhas.first()).toContainText(brl(clube.vc!))
  await expect(linhas.first()).toContainText(clube.cl!)
  await expect(linhas.first()).toContainText(`${brl(clube.v)} sem clube`)
  await expect(linhas.first()).toContainText('menor preço, com clube')
  await expect(page.getByText(`sem clube: ${brl(outros[0].v)}`)).toBeVisible()

  await page.getByRole('button', { name: 'ignorar preços de clube' }).click()
  await expect(linhas.first()).toContainText(brl(outros[0].v))
  await expect(page.getByText('menor preço, com clube')).toHaveCount(0)
  await expect(linhas.filter({ hasText: clube.cl! })).toHaveCount(0)

  // a escolha vale no site todo e continua depois de recarregar
  await page.reload()
  await expect(page.getByRole('button', { name: 'ignorar preços de clube' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(linhas.first()).toContainText(brl(outros[0].v))
})

test('listagem: o cartão mostra os dois preços e os filtros separam quem tem clube de quem não tem', async ({
  page,
}) => {
  const { clube, outros } = casos[0]
  await page.goto(`/busca?q=${encodeURIComponent(nomes.get(clube.p)!)}`)
  const cartao = page.locator('main div', { has: page.locator(`a[href="/produto/${clube.p}"]`) }).last()
  const grade = page.locator('main')
  await expect(grade.getByText(`${brl(clube.v)} sem clube`).first()).toBeVisible()
  await expect(grade.getByText('exige cadastro no clube').first()).toBeVisible()
  await expect(cartao).toBeVisible()

  await page.getByRole('button', { name: 'ignorar preços de clube' }).click()
  await expect(grade.getByText('exige cadastro no clube')).toHaveCount(0)
  await expect(grade.getByText(brl(outros[0].v)).first()).toBeVisible()

  // só clube: a lista fica com exatamente os produtos que têm preço de clube
  await page.goto('/busca?q=refrigerante')
  await page.getByRole('button', { name: 'só preços de clube' }).click()
  await expect(page.getByText(/^\d+ produtos encontrados$/)).toBeVisible()
  const cartoes = await page
    .locator('main a[href^="/produto/"]')
    .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')!.split('/').pop()!))])
  for (const id of cartoes) expect(porProduto.get(id)!.some(valido), id).toBe(true)
})

test('ordenar por menor preço usa o preço de clube, e ignorar o clube refaz a ordem', async ({ page }) => {
  // os dois valores do mesmo mercado aparecem na tela; a ordem é conferida pelo id dos cartões
  const menor = (id: string, comClube: boolean) =>
    Math.min(...porProduto.get(id)!.map((p) => (comClube && valido(p) ? p.vc! : p.v)))
  await page.goto('/busca?q=refrigerante&ordem=menor')
  const ids = () =>
    page
      .locator('main a[href^="/produto/"]')
      .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')!.split('/').pop()!))])
  await expect(page.getByText(/^\d+ produtos encontrados$/)).toBeVisible()
  for (const comClube of [true, false]) {
    await page.getByRole('button', { name: comClube ? 'com e sem clube' : 'ignorar preços de clube' }).click()
    const valores = (await ids()).map((id) => menor(id, comClube))
    expect(valores.length).toBeGreaterThan(1)
    expect(valores).toEqual([...valores].sort((a, b) => a - b))
  }
})

test('precificação: a referência usa o preço de clube e avisa', async ({ page }) => {
  // o campo sugere 8 nomes: usa um produto cujo nome completo só acha ele
  const unico = casos.find(({ clube }) => {
    const nome = nomes.get(clube.p)!.toLowerCase()
    return [...nomes.values()].filter((n) => n.toLowerCase().includes(nome)).length === 1
  })!
  const { clube, outros } = unico
  const nome = nomes.get(clube.p)!
  await page.goto('/precificacao')
  await page.getByPlaceholder('digite o nome do produto...').fill(nome)
  await page.getByRole('button', { name: nome, exact: true }).click()
  const media = [clube.vc!, ...outros.map((p) => p.v)].reduce((a, b) => a + b, 0) / (outros.length + 1)
  await expect(page.getByText(`média da região ${brl(media)}`, { exact: false })).toContainText(
    `menor preço ${brl(clube.vc!)}`,
  )
  await expect(page.getByRole('note').filter({ hasText: 'Referência com preço de clube' })).toBeVisible()
  await expect(page.getByText(`${brl(clube.v)} sem clube`)).toBeVisible()
})

test('página dos clubes: cada clube no seu bloco, com todas as ofertas dele', async ({ page }) => {
  const porClube = new Map<string, Preco[]>()
  for (const p of precos.filter(valido)) porClube.set(p.cl!, [...(porClube.get(p.cl!) ?? []), p])
  await page.goto('/clubes')
  const escolha = page.getByRole('group', { name: 'escolher o clube' })
  await expect(escolha.getByRole('button')).toHaveCount(porClube.size + 1)
  await expect(page.locator('main section')).toHaveCount(porClube.size)
  // o clube sem oferta não some: aparece com o motivo
  const semOferta = page.getByRole('complementary', { name: 'Clubes sem preço publicado hoje' })
  await expect(semOferta.getByText('Sou Festval')).toBeVisible()
  await expect(semOferta.getByRole('listitem')).toHaveCount(5 - porClube.size)

  // escolhendo um clube, sobra só ele, e a lista toda dele aparece
  const [nome, ofertas] = [...porClube].sort((a, b) => a[1].length - b[1].length)[0]
  await escolha.getByRole('button', { name: nome }).click()
  await expect(page).toHaveURL(/clube=/)
  await expect(page.locator('main section')).toHaveCount(1)
  const cartoes = page.locator('main section li')
  await expect(cartoes).toHaveCount(Math.min(48, ofertas.length))

  // cada cartão traz o clube, o preço de clube e o preço de quem não é cadastrado
  await page.getByRole('button', { name: 'menor preço' }).click()
  const barata = [...ofertas].sort((a, b) => a.vc! - b.vc! || nomes.get(a.p)!.localeCompare(nomes.get(b.p)!, 'pt-BR'))[0]
  await expect(cartoes.first()).toContainText(nome)
  await expect(cartoes.first()).toContainText(brl(barata.vc!))
  await expect(cartoes.first()).toContainText(`${brl(barata.v)} sem clube`)

  await page.getByLabel('procurar nos preços de clube').fill(nomes.get(barata.p)!)
  await expect(cartoes.first().getByRole('link').first()).toHaveAttribute('href', `/produto/${barata.p}`)
  await page.getByLabel('procurar nos preços de clube').fill('produto que não existe')
  await expect(page.getByText('nenhum preço de clube com esse filtro')).toBeVisible()
})
