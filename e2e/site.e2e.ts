import { readFileSync } from 'node:fs'
import { expect, test } from 'playwright/test'
import type { Page } from 'playwright/test'
import { simularFotosExternas } from './fotos-externas'

// a base real, lida direto dos jsons, pra conferir as contas que a tela mostra
interface Preco {
  p: string
  m: string
  v: number
  a: 0 | 1
  vc?: number
  cf?: string
}
const lerJson = <T>(arquivo: string): T => JSON.parse(readFileSync(new URL(`../src/data/${arquivo}`, import.meta.url), 'utf8'))
const precos = lerJson<Preco[]>('prices.json')
const produtos = lerJson<{ id: string; n: string; b: string | null }[]>('products.json')
const mercados = lerJson<{ id: string; name: string }[]>('markets.json')
const brl = (valor: number) => valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// o que entra na comparação: o preço de clube enquanto a oferta vale, senão o normal
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const efetivo = (p: Preco) => (p.vc && (!p.cf || p.cf >= hoje) ? p.vc : p.v)

const emEstoque = (produtoId: string) => precos.filter((p) => p.p === produtoId && p.a === 1)

// nenhuma página pode ter erro de JavaScript nem de hidratação no console
let erros: string[] = []
test.beforeEach(({ page }) => {
  erros = []
  page.on('pageerror', (e) => erros.push(e.message))
  page.on('console', (m) => {
    // o 404 de propósito aparece no console como recurso não encontrado: não é erro da página
    if (m.type() === 'error' && !/status of 404/.test(m.text())) erros.push(m.text())
  })
})
test.afterEach(() => {
  expect(erros).toEqual([])
})

test('a página do Mercavel carrega sem baixar a base de preços e a busca acha um produto', async ({ page }) => {
  // o Next dá nomes com hash aos arquivos: em vez do nome, o teste procura no conteúdo do JS baixado
  // um produto que não aparece na home. Se ele estiver em algum JS, a base inteira foi baixada.
  const scripts: Promise<string>[] = []
  const indiceReqs: string[] = []
  page.on('request', (req) => {
    if (req.url().includes('/dados/busca-indice.json')) indiceReqs.push(req.url())
  })
  page.on('response', (r) => {
    if (r.request().resourceType() === 'script') scripts.push(r.text().catch(() => ''))
  })
  const marcador = produtos[produtos.length - 1].id
  const baixouABase = async () => (await Promise.all(scripts)).some((js) => js.includes(marcador))

  const resposta = await page.goto('/supermercados')
  expect(await resposta!.text()).not.toContain(marcador)
  await expect(page.getByRole('heading', { name: 'Onde sua compra custa menos em Cascavel' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Produtos em destaque' })).toBeVisible()
  await expect(page.getByText(`${produtos.length.toLocaleString('pt-BR')} produtos`, { exact: false }).first()).toBeVisible()
  await page.waitForLoadState('networkidle')
  expect(scripts.length).toBeGreaterThan(0)
  expect(await baixouABase()).toBe(false)

  await page.getByRole('textbox', { name: 'Buscar produto', exact: true }).fill('arroz')
  await page.getByRole('button', { name: 'Buscar', exact: true }).click()
  await expect(page).toHaveURL(/\/busca\?q=arroz/)
  await expect(page.getByRole('heading', { name: 'Resultados pra "arroz"' })).toBeVisible()
  // mesma regra da busca: nome + marca, sem acento
  const esperados = produtos.filter((p) =>
    `${p.n} ${p.b ?? ''}`
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .includes('arroz'),
  ).length
  expect(esperados).toBeGreaterThan(0)
  await expect(page.getByText(`${esperados} produtos encontrados`)).toBeVisible()
  await expect(page.locator('a[href^="/produto/"]').first()).toBeVisible()
  // agora a busca usa apenas o índice compacto, sem baixar a base completa
  await page.waitForLoadState('networkidle')
  expect(indiceReqs.length).toBeGreaterThan(0)
  expect(await baixouABase()).toBe(false)
})

test('a página de produto mostra a tabela de preços e o histórico', async ({ page }) => {
  const produto = produtos.find((p) => emEstoque(p.id).length >= 2)!
  const ofertas = emEstoque(produto.id).sort((a, b) => efetivo(a) - efetivo(b))

  await page.goto(`/produto/${produto.id}`)
  await expect(page.getByRole('heading', { level: 1, name: produto.n })).toBeVisible()
  const tabela = page.locator('table').filter({ has: page.getByRole('columnheader', { name: 'fonte' }) })
  await expect(tabela).toBeVisible()
  await expect(tabela.locator('tbody tr')).toHaveCount(ofertas.length)
  await expect(tabela.locator('tbody tr').first()).toContainText(brl(efetivo(ofertas[0])))
  await expect(tabela.locator('tbody tr').first()).toContainText('menor preço')

  await expect(page.getByRole('heading', { name: /Histórico de preços/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /evolução do menor preço/ })).toBeVisible()
})

test('a cesta soma os itens, compara os mercados e sugere a divisão', async ({ page }) => {
  // dois produtos com estoque em pelo menos 2 mercados em comum
  let par: { a: string; b: string; comuns: string[] } | undefined
  for (let i = 0; i < produtos.length && !par; i++) {
    for (let j = i + 1; j < Math.min(produtos.length, i + 50) && !par; j++) {
      const ma = new Set(emEstoque(produtos[i].id).map((p) => p.m))
      const comuns = emEstoque(produtos[j].id)
        .map((p) => p.m)
        .filter((m) => ma.has(m))
      if (comuns.length >= 2) par = { a: produtos[i].id, b: produtos[j].id, comuns }
    }
  }
  expect(par).toBeDefined()
  const { a, b, comuns } = par!
  const preco = (produto: string, mercado: string) => emEstoque(produto).find((p) => p.m === mercado)!.v

  await page.goto(`/cesta?c=${encodeURIComponent(`${a}:2,${b}:1`)}`)
  await expect(page).toHaveURL(/\/lista\?.*aba=comparar/)
  await expect(page.getByRole('heading', { name: 'Compare sua lista nos mercados' })).toBeVisible()
  await expect(page.getByText('2 produtos · 3 itens')).toBeVisible()
  // Link compartilhado preenche só a comparação (os 3 itens da aba); a lista atual segue sem
  // pendentes, então o topo mostra "Lista" sem número.
  await expect(page.locator('header').getByRole('link', { name: 'Lista', exact: true })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Comparar nos mercados (3)' })).toHaveAttribute('aria-selected', 'true')

  const totais = page.getByRole('heading', { name: 'Total em cada supermercado' }).locator('..')
  for (const m of comuns) {
    const nome = mercados.find((x) => x.id === m)!.name
    const linha = totais.locator('li', { hasText: nome })
    await expect(linha).toContainText('lista completa')
    await expect(linha).toContainText(brl(2 * preco(a, m) + preco(b, m)))
  }

  const menorA = Math.min(...emEstoque(a).map((p) => p.v))
  const menorB = Math.min(...emEstoque(b).map((p) => p.v))
  const dividida = page.getByRole('region', { name: /Lista otimizada/ })
  await expect(dividida).toBeVisible()
  await expect(dividida).toContainText(brl(Math.round((2 * menorA + menorB) * 100) / 100))
})

test('rota inexistente mostra a página 404 e as URLs antigas do /Mercavel/ redirecionam', async ({ page }) => {
  const resposta = await page.goto('/essa-pagina-nao-existe')
  expect(resposta!.status()).toBe(404)
  await expect(page.getByText('404')).toBeVisible()
  await expect(page.getByText('essa página não existe')).toBeVisible()
  await page.getByRole('link', { name: 'voltar pro início' }).click()
  await expect(page).toHaveURL(/\/$/)

  await page.goto('/produto/produto-que-nao-existe-zzzzzz')
  await expect(page.getByText('essa página não existe')).toBeVisible()

  // endereço do GitHub Pages: /Mercavel/<caminho> vai pro mesmo caminho na raiz
  await page.goto('/Mercavel/mercados')
  await expect(page).toHaveURL(/\/mercados$/)
  await expect(page.getByRole('heading', { name: 'Estabelecimentos monitorados' })).toBeVisible()
})

test('a home é estática e focada em mercados: abre sem baixar a base, mostra diferenças e verticais secundárias', async ({ page }) => {
  const scripts: Promise<string>[] = []
  page.on('response', (r) => {
    if (r.request().resourceType() === 'script') scripts.push(r.text().catch(() => ''))
  })
  const marcador = produtos[produtos.length - 1].id
  const resposta = await page.goto('/')
  expect(await resposta!.text()).not.toContain(marcador)
  await page.waitForLoadState('networkidle')
  expect((await Promise.all(scripts)).some((js) => js.includes(marcador))).toBe(false)

  await expect(page.getByRole('heading', { level: 1, name: 'Onde está mais barato em Cascavel hoje?' })).toBeVisible()
  await expect(page.getByText(`${produtos.length.toLocaleString('pt-BR')} produtos em`)).toBeVisible()
  const cartoes = page.locator('section[aria-labelledby="verticais-titulo"] a')
  await expect(cartoes).toHaveCount(2)
  await expect(cartoes.nth(0)).toContainText('Combustível (Bombavel)')
  await expect(cartoes.nth(1)).toContainText('Farmácia (Medivel)')

  await cartoes.nth(0).click()
  await expect(page).toHaveURL(/\/bomba$/)
  await expect(page.getByRole('heading', { name: 'Onde o combustível custa menos em Cascavel' })).toBeVisible()
  await page.goto('/')
  await cartoes.nth(1).click()
  await expect(page).toHaveURL(/\/medivel$/)
})

test('a home no celular (360px): sem estourar largura, atalho busca em um toque e o + atualiza o contador', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await simularFotosExternas(page)
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Onde a diferença está grande' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false)

  await page.getByRole('button', { name: /^Adicionar .+ para comparar$/ }).first().click()
  await expect(
    page.locator('header').getByRole('link', { name: 'Lista com 1 item pendente', exact: true }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'arroz 5kg' }).click()
  await expect(page).toHaveURL(/\/busca\?q=arroz%205kg/)
})

test('a busca única do portal acha combustível e remédio, cada um na sua vertical', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('searchbox', { name: 'Buscar produto nos mercados de Cascavel' }).fill('gasolina')
  await page.getByRole('button', { name: 'Comparar', exact: true }).click()
  await expect(page).toHaveURL(/\/busca\?q=gasolina/)
  const combustiveis = page.locator('section[aria-labelledby="busca-bombavel"]')
  await expect(combustiveis.getByRole('link', { name: /Google Maps/ }).first()).toBeVisible()
  await expect(combustiveis).toContainText('GASOLINA COMUM')

  // a bandeira do posto vira logo quando existe (posto de bandeira branca fica sem imagem)
  await page.goto('/busca?q=raizen')
  await expect(page.locator('section[aria-labelledby="busca-bombavel"] img[src="/logos/postos/raizen.png"]').first()).toBeVisible()

  await page.goto('/busca?q=dipirona')
  const remedios = page.locator('section[aria-labelledby="busca-medivel"]')
  await expect(remedios).toContainText(/preços encontrados/)
  await expect(remedios.locator('p', { hasText: /dipirona/i }).first()).toBeVisible()
  await expect(remedios.locator('img[src^="/logos/farmacias/"]').first()).toBeVisible()
  // cada remédio leva à rede da farmácia no Google Maps e no Waze
  await expect(remedios.getByRole('link', { name: /Google Maps/ }).first()).toHaveAttribute(
    'href',
    /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Farm.+Cascavel/,
  )
  await expect(remedios.getByRole('link', { name: /Waze/ }).first()).toHaveAttribute('href', /^https:\/\/waze\.com\/ul\?q=Farm.+&navigate=yes$/)
  // a aba "remédios" mostra só a vertical, e o link leva o termo pro Medivel
  await page.getByRole('button', { name: /^remédios/ }).click()
  await expect(page).toHaveURL(/v=medivel/)
  await expect(page.locator('section[aria-labelledby="busca-bombavel"]')).toHaveCount(0)
  await page.getByRole('link', { name: /abrir o Medivel/ }).click()
  await expect(page).toHaveURL(/\/medivel\?q=dipirona/)
  await expect(page.getByRole('searchbox', { name: 'buscar remédio' })).toHaveValue('dipirona')
  await expect(page.getByRole('link', { name: /Google Maps/ }).first()).toBeVisible()
})

test('Bombavel: cada menor preço compara com a média e abre o posto no Google Maps e no Waze', async ({ page }) => {
  await page.goto('/bomba')
  const cartao = page.locator('div', { hasText: /^GASOLINA COMUM/ }).last()
  await expect(cartao).toContainText('abaixo da média')
  await expect(cartao).toContainText('postos')
  const maps = cartao.getByRole('link', { name: /Google Maps/ })
  const waze = cartao.getByRole('link', { name: /Waze/ })
  await expect(maps).toHaveAttribute('href', /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=.+Cascavel/)
  await expect(waze).toHaveAttribute('href', /^https:\/\/waze\.com\/ul\?q=.+Cascavel.+&navigate=yes$/)
  await expect(maps).toHaveAttribute('target', '_blank')
  await expect(maps).toHaveAttribute('rel', /noopener/)
})

test('a página de privacidade existe e o rodapé leva a ela e ao aviso de erro', async ({ page }) => {
  await page.goto('/supermercados')
  await page.getByRole('link', { name: 'Privacidade' }).click()
  await expect(page).toHaveURL(/\/privacidade$/)
  await expect(page.getByRole('heading', { name: 'Privacidade', level: 1 })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Avisar um erro' })).toHaveAttribute('href', /^mailto:/)
})

test('Categorias, Mercados e Dashboard mostram uma vertical por vez e as abas trocam', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Tudo', exact: true })).toHaveCount(0)

  await page.goto('/categorias')
  await expect(page.getByRole('button', { name: 'Tudo', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Categorias de supermercado' })).toBeVisible() // abre em Supermercados
  await expect(page.getByRole('heading', { name: 'Tipos de combustível' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Combustíveis' }).click()
  await expect(page.getByRole('heading', { name: 'Gasolina Comum' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Categorias de remédios e produtos de farmácia' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Tipos de combustível' })).toBeVisible()

  // cada categoria de farmácia leva ao Medivel já filtrado
  await page.getByRole('button', { name: 'Remédios' }).click()
  await expect(page.getByRole('heading', { name: 'Categorias de remédios e produtos de farmácia' })).toBeVisible()
  await page.getByRole('link', { name: /Cuidados com a pele/ }).click()
  await expect(page).toHaveURL(/\/medivel\?categoria=pele$/)
  await expect(page.getByLabel('filtrar por categoria')).toHaveValue('pele')
  await expect(page.getByText(/preços coletados:/i)).toBeVisible()
  await expect(page.getByText(/protetor|hidratante|sérum|serum|facial|creme/i).first()).toBeVisible()

  await page.goto('/mercados')
  await expect(page.getByRole('button', { name: 'Tudo', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Postos de combustível' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Combustíveis' }).click()
  await expect(page.getByRole('heading', { name: 'Postos de combustível' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Google Maps/ }).first()).toHaveAttribute('href', /google\.com\/maps/)
  await page.getByRole('button', { name: 'Remédios' }).click()
  await expect(page.getByRole('heading', { name: 'Redes de farmácia' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Pague Menos' })).toBeVisible()

  await page.goto('/dashboard')
  await expect(page.getByRole('button', { name: 'Tudo', exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Supermercados' })).toBeVisible() // abre em Supermercados
  await expect(page.getByText(/Comparando \d+ mercados de Cascavel/)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Combustíveis' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Combustíveis' }).click()
  await expect(page.getByRole('heading', { name: 'Combustíveis' })).toBeVisible()
  await expect(page.getByText(/Pesquisa semanal da ANP/)).toBeVisible()
  await page.getByRole('button', { name: 'Remédios' }).click()
  await expect(page.getByRole('heading', { name: 'Remédios e farmácia' })).toBeVisible()
  await expect(page.getByText('maior diferença encontrada')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Combustíveis' })).toHaveCount(0)
})

test('o Medivel abre em Medicamentos, e a URL e a busca continuam valendo', async ({ page }) => {
  const categoria = page.getByLabel('filtrar por categoria')
  // sem nada na URL: Medicamentos, e o primeiro preço não é de perfume
  await page.goto('/medivel')
  await expect(categoria).toHaveValue('medicamentos')
  await expect(page.getByText(/preços coletados:/i)).toBeVisible()
  await expect(page.getByText(/Paco Rabanne/i)).toHaveCount(0)
  // a pessoa pode trocar para todas as categorias
  await categoria.selectOption('')
  await expect(categoria).toHaveValue('')
  // categoria na URL: vale a da URL
  await page.goto('/medivel?categoria=perfumes')
  await expect(categoria).toHaveValue('perfumes')
  // busca vinda da busca única: sem categoria padrão
  await page.goto('/medivel?q=dipirona')
  await expect(categoria).toHaveValue('')
  await expect(page.getByLabel('filtrar por categoria')).toBeVisible()
})

test('páginas de combustível: preço real por posto, mapa e compartilhar', async ({ page }) => {
  for (const [rota, titulo] of [
    ['/gasolina-mais-barata-cascavel', 'Gasolina mais barata em Cascavel (PR)'],
    ['/etanol-cascavel', 'Preço do etanol em Cascavel (PR)'],
    ['/gas-de-cozinha-cascavel', 'Preço do gás de cozinha em Cascavel (PR)'],
  ] as const) {
    await page.goto(rota)
    await expect(page.getByRole('heading', { name: titulo, level: 1 })).toBeVisible()
    await expect(page.getByRole('row').nth(1)).toContainText('R$')
    await expect(page.getByRole('link', { name: /Abrir no Google Maps/ })).toHaveAttribute('href', /google\.com\/maps/)
    await expect(page.getByRole('link', { name: /Compartilhar no WhatsApp/ })).toHaveAttribute('href', /^https:\/\/wa\.me\/\?text=/)
  }
  // a página aparece com preço no título da aba (é o que o Google mostra)
  await page.goto('/gasolina-mais-barata-cascavel')
  await expect(page).toHaveTitle(/a partir de R\$/)
  // o Bombavel leva ao ranking
  await page.goto('/bomba')
  await page.getByRole('link', { name: 'etanol', exact: true }).click()
  await expect(page).toHaveURL(/\/etanol-cascavel$/)
  // endereço de combustível que não existe continua dando 404
  await page.goto('/diesel-cascavel-que-nao-existe')
  await expect(page.getByText('essa página não existe')).toBeVisible()
})

test('o achado de um produto, de um combustível e de um remédio tem botão de WhatsApp', async ({ page }) => {
  await page.goto('/bomba')
  await expect(page.getByRole('link', { name: /Compartilhar no WhatsApp/ }).first()).toHaveAttribute('href', /wa\.me/)
  await expect(page.getByRole('link', { name: /Preço diferente na loja/ }).first()).toHaveAttribute('href', /^mailto:.*erro%20de%20pre%C3%A7o/)
  await page.goto('/medivel')
  await expect(page.getByRole('link', { name: /Compartilhar no WhatsApp/ }).first()).toHaveAttribute('href', /wa\.me/)
  await expect(page.getByRole('link', { name: /Preço diferente na loja/ }).first()).toHaveAttribute('href', /^mailto:/)
})

test('cada página mostra as fotos do seu assunto e a página de créditos lista as fotos', async ({ page }) => {
  // rota -> quantas fotos de public/fotos ela carrega (o carrossel de cada vertical tem 3; a home e as páginas
  // gerais têm um carrossel por vertical)
  const rotas: [string, number][] = [
    ['/', 0],
    ['/supermercados', 3],
    ['/bomba', 3],
    ['/medivel', 3],
    ['/mercados', 9],
    ['/categorias', 9],
    ['/dashboard', 9],
    ['/lista', 0],
    ['/contribuir', 3],
    ['/precificacao', 3],
    ['/mercado/festval', 1], // a loja do mercado: uma foto só, parada
    ['/mercado/riviera', 0], // sem foto desse mercado: nada de foto trocada
  ]
  for (const [rota, quantas] of rotas) {
    await page.goto(rota)
    const fotos = page.locator(SELETOR_FOTOS)
    await expect(fotos, rota).toHaveCount(quantas)
    for (let i = 0; i < quantas; i++) {
      const foto = fotos.nth(i)
      await foto.scrollIntoViewIfNeeded()
      await expect.poll(() => foto.evaluate((img: HTMLImageElement) => img.naturalWidth), { message: `${rota} foto ${i}` }).toBeGreaterThan(0)
    }
  }

  await page.goto('/creditos')
  await expect(page.getByRole('heading', { name: 'Créditos das imagens' })).toBeVisible()
  await expect(page.getByText('Festval, Av. Brasil, Cascavel (PR)')).toBeVisible()
  await expect(page.getByRole('link', { name: 'ver no Google Maps' })).toHaveCount(10)
  await expect(page.getByRole('link', { name: 'ver no Commons' })).toHaveCount(5)
})

// o Next serve as fotos por /_next/image?url=%2Ffotos%2F...; o arquivo original continua em public/fotos
const SELETOR_FOTOS = 'img[src^="/fotos/"], img[src*="%2Ffotos%2F"]'

// a foto que está à vista no destaque: a única com opacidade 1 (as outras ficam transparentes por baixo)
const fotoAVista = (page: Page) =>
  page.locator(`section :is(${SELETOR_FOTOS})`).evaluateAll((imgs) =>
    imgs
      .filter((i) => getComputedStyle(i).opacity === '1')
      .map((i) => {
        const src = i.getAttribute('src')
        if (!src) return null
        if (src.startsWith('/fotos/')) return src.split('?')[0]
        try {
          const original = new URL(src, 'http://localhost').searchParams.get('url')
          if (original?.startsWith('/fotos/')) return original
        } catch {
          // src relativo do otimizador
        }
        return src
      }),
  )

test('o destaque troca de foto sozinho, os pontos escolhem a foto e a pausa segura a troca', async ({ page }) => {
  await page.clock.install()
  await page.goto('/supermercados')
  await expect.poll(() => fotoAVista(page)).toEqual(['/fotos/mercado-festval.jpg'])

  await page.clock.runFor(6100)
  await expect.poll(() => fotoAVista(page)).toEqual(['/fotos/mercado-muffato.jpg'])
  await expect(page.getByText('Foto: Super Muffato, Av. Brasil, Cascavel (PR)')).toBeVisible()

  await page.getByRole('button', { name: 'Mostrar a foto 3 de 3' }).click()
  await expect.poll(() => fotoAVista(page)).toEqual(['/fotos/mercado-irani.jpg'])

  await page.getByRole('button', { name: 'Pausar fotos' }).first().click()
  await page.clock.runFor(13000)
  await page.waitForTimeout(1300)
  expect(await fotoAVista(page)).toEqual(['/fotos/mercado-irani.jpg'])

  await page.getByRole('button', { name: 'Retomar fotos' }).first().click()
  await page.clock.runFor(6100)
  await expect.poll(() => fotoAVista(page)).toEqual(['/fotos/mercado-festval.jpg'])
})

test('com "reduzir movimento" ligado as fotos não trocam sozinhas', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await page.goto('/bomba')
  await expect(page.getByRole('button', { name: 'Retomar fotos' }).first()).toBeVisible()
  await page.clock.runFor(13000)
  await page.waitForTimeout(1300)
  expect(await fotoAVista(page)).toEqual(['/fotos/posto-ipiranga.jpg'])
})

test('buscar "alcatra" mostra a carne por quilo, não o conhaque de alcatrão', async ({ page }) => {
  await page.goto('/busca?q=alcatra')
  const mercado = page.locator('section[aria-labelledby="busca-mercavel"]')
  await expect(mercado.getByRole('heading', { name: /^Alcatra/ })).toBeVisible()
  await expect(mercado.getByText('/kg').first()).toBeVisible()
  await expect(mercado.getByText(/Alcatr[aã]o/)).toHaveCount(0)
})
