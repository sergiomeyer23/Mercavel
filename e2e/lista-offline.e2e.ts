import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test } from 'playwright/test'

const CASCA = 'mercavel-lista-casca-'
const BUSCA = 'mercavel-busca-v1'
const LISTAS = 'mercavel:listas-genericas:v2'
const PRONTIDAO = 'Arquivos para abrir a lista offline estão guardados agora neste navegador.'

test('lista offline conserva os itens, abre backup e isola o cache', async ({ page, context }) => {
  await page.goto('/busca?q=arroz')
  await expect.poll(() => page.evaluate(() => caches.keys())).toEqual([BUSCA])
  await page.goto('/')
  expect(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length)).toBe(0)

  await page.goto('/lista')
  const produto = page.getByLabel('Produto', { exact: true })
  await produto.fill('Aveia fictícia')
  await produto.press('Enter')
  const pronta = page.getByText(PRONTIDAO)
  await expect(pronta).toBeVisible()
  const respostaOnline = await page.reload()
  await expect(pronta).toBeVisible()
  const html = await respostaOnline!.text()

  const inventario = await page.evaluate(async ({ prefixo, html }) => {
    const nomes = await caches.keys()
    const nome = nomes.find((chave) => chave.startsWith(prefixo))!
    const arquivos = (await (await caches.open(nome)).keys()).map((r) => r.url)
    const documento = new DOMParser().parseFromString(html, 'text/html')
    const recursosDoHtml = [...documento.querySelectorAll('[src], [href]')]
      .map((el) => el.getAttribute('src') ?? el.getAttribute('href') ?? '')
      .filter((url) => /^\/_next\/static\/.*\.(?:js|css)(?:\?|$)/.test(url))
      .map((url) => new URL(url, location.origin).href)
    return { nomes, arquivos, recursosDoHtml, escopo: (await navigator.serviceWorker.getRegistration('/lista'))?.scope }
  }, { prefixo: CASCA, html })
  expect(inventario.escopo).toBe(new URL('/lista', page.url()).href)
  expect(inventario.nomes).toContain(BUSCA)
  expect(inventario.arquivos.sort()).toEqual([...new Set([inventario.escopo, ...inventario.recursosDoHtml])].sort())

  await page.getByRole('button', { name: 'Backup desta lista' }).click()
  const link = await page.getByLabel('Endereço do backup desta lista').inputValue()
  await context.setOffline(true)
  const respostaOffline = await page.reload()
  expect(respostaOffline?.fromServiceWorker()).toBe(true)
  await expect(page.getByLabel('Marcar Aveia fictícia como pego')).toBeVisible()
  await page.getByLabel('Marcar Aveia fictícia como pego').check()
  await page.getByRole('button', { name: 'Editar Aveia fictícia' }).click()
  await page.locator('input[id^="editar-nome-"]').fill('Aveia editada')
  await page.getByRole('button', { name: 'Salvar item' }).click()
  await produto.fill('Item para excluir')
  await produto.press('Enter')
  await page.getByRole('button', { name: 'Remover Item para excluir' }).click()

  const downloads: string[] = []
  page.on('request', (requisicao) => downloads.push(requisicao.url()))
  await page.getByRole('tab', { name: /Comparar nos mercados/ }).click()
  await expect(page.getByRole('status')).toContainText('Conecte-se à internet para comparar')
  await page.getByRole('button', { name: 'Voltar para minha lista' }).click()
  await page.reload()
  await expect(page.getByLabel('Marcar Aveia editada como pego')).toBeChecked()
  await expect(page.getByText('Item para excluir')).toHaveCount(0)
  expect(downloads).not.toEqual(expect.arrayContaining([expect.stringMatching(/\/dados\/|busca-indice/)]))

  const backup = await context.newPage()
  await backup.goto(link)
  await expect(backup.getByRole('region', { name: 'Prévia do backup da lista' })).toBeVisible()
  await backup.getByRole('button', { name: 'Cancelar' }).click()
  await expect(backup.getByLabel('Marcar Aveia editada como pego')).toBeChecked()
  await backup.close()

  await context.setOffline(false)
  await page.reload()
  await expect(page.getByLabel('Marcar Aveia editada como pego')).toBeChecked()
  expect(downloads.some((url) => new URL(url).pathname === '/api/lista-offline')).toBe(false)
})

test('lista online se o navegador bloquear Service Worker', async ({ browser, baseURL }) => {
  const contexto = await browser.newContext({ serviceWorkers: 'block' })
  try {
    const pagina = await contexto.newPage()
    await pagina.goto(new URL('/lista', baseURL).href)
    await expect(pagina.getByLabel('Produto', { exact: true })).toBeVisible()
    expect(await pagina.evaluate(() => navigator.serviceWorker.controller)).toBeNull()
    await expect(pagina.getByText(PRONTIDAO)).toHaveCount(0)
  } finally {
    await contexto.close()
  }
})

test('endereço com barra final abre a lista canônica offline e online sem casca', async ({ page, context, baseURL }) => {
  await page.goto('/lista')
  const produto = page.getByLabel('Produto', { exact: true })
  await produto.fill('Farinha fictícia')
  await produto.press('Enter')
  await expect(page.getByText(PRONTIDAO)).toBeVisible()
  const canonico = new URL('/lista?origem=teste#teste', baseURL!).href
  const comBarra = '/lista/?origem=teste#teste'

  await context.setOffline(true)
  await page.goto(comBarra)
  await expect(page).toHaveURL(canonico)
  await expect(page.getByLabel('Marcar Farinha fictícia como pego')).toBeVisible()

  await page.evaluate(async (prefixo) => {
    const nome = (await caches.keys()).find((chave) => chave.startsWith(prefixo))!
    const cache = await caches.open(nome)
    await cache.delete('/lista')
  }, CASCA)
  await context.setOffline(false)
  const resposta = await page.goto(comBarra)
  expect(resposta?.status()).toBe(200)
  await expect(page).toHaveURL(canonico)
  await expect(page.getByLabel('Marcar Farinha fictícia como pego')).toBeVisible()
})

test('aviso de prontidão some com arquivo removido e volta só depois de restaurar a casca', async ({ page, context }) => {
  await page.goto('/lista')
  const produto = page.getByLabel('Produto', { exact: true })
  await produto.focus()
  const aviso = page.getByText(PRONTIDAO)
  await expect(aviso).toBeVisible()
  await expect(produto).toBeFocused()
  await context.setOffline(true)
  await page.evaluate(async (prefixo) => {
    const nome = (await caches.keys()).find((chave) => chave.startsWith(prefixo))!
    const cache = await caches.open(nome)
    const arquivo = (await cache.keys()).find((entrada) => new URL(entrada.url).pathname.endsWith('.css'))!
    await cache.delete(arquivo)
  }, CASCA)
  await expect(aviso).toBeHidden({ timeout: 5000 })
  expect(await page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated')

  await context.setOffline(false)
  await expect(aviso).toBeVisible({ timeout: 10000 })
  await expect(produto).toBeFocused()
  await expect(aviso).toBeHidden({ timeout: 10000 })
})

test('dados de uma lista de versão futura permanecem intactos ao abrir a casca offline', async ({ page, context }) => {
  await page.goto('/lista')
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated')
  const original = JSON.stringify({ schemaVersion: 999, dados: { campoFuturo: [1, 2, 3] } })
  await page.evaluate(([chave, valor]) => localStorage.setItem(chave, valor), [LISTAS, original])
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('status')).toContainText('Sua lista foi salva por uma versão mais nova')
  expect(await page.evaluate((chave) => localStorage.getItem(chave), LISTAS)).toBe(original)
})

test('publicações sucessivas, timeout, instalação incompleta e desligamento no mesmo domínio', async ({ page, context }) => {
  const template = readFileSync('scripts/lista-sw.js', 'utf8')
  let versao = 'v1'
  let ativo = true
  let quebrado = false
  let rede: 'normal' | 'lenta' | 'corpo-lento' | 'erro' | 'portal' | 'redirect' = 'normal'
  const servidor = createServer((pedido, resposta) => {
    const caminho = new URL(pedido.url ?? '/', 'http://localhost').pathname
    const js = `/_next/static/chunks/${versao}.js`
    if (caminho === '/lista/sw.js') {
      resposta.setHeader('Content-Type', 'text/javascript')
      resposta.setHeader('Cache-Control', 'no-store')
      resposta.setHeader('Service-Worker-Allowed', '/lista')
      resposta.end(`const MANIFESTO = ${JSON.stringify({ ativo, versao, arquivos: [js] })};\n${template}`)
    } else if (caminho === '/lista' && rede === 'normal') {
      resposta.setHeader('Content-Type', 'text/html')
      resposta.end(`<!doctype html><title>${versao}</title><body style="min-height:2000px"><div data-mercavel-pagina="lista"><script src="${js}"></script></div></body>`)
    } else if (caminho === js && !quebrado) {
      resposta.setHeader('Content-Type', 'text/javascript')
      resposta.end('document.body.dataset.pronto = "sim";')
    } else if (caminho === '/lista') {
      if (rede === 'erro') return resposta.writeHead(503).end('Indisponível')
      if (rede === 'redirect') return resposta.writeHead(302, { Location: '/portal' }).end()
      if (rede === 'portal') return resposta.writeHead(200, { 'Content-Type': 'text/html' }).end('<title>Portal do Wi-Fi</title>')
      const inicioHtml = '<!doctype html><title>Resposta lenta da rede</title><div data-mercavel-pagina="lista">'
      resposta.setHeader('Content-Type', 'text/html')
      if (rede === 'corpo-lento') resposta.write(inicioHtml)
      const espera = setTimeout(() => {
        resposta.end(rede === 'corpo-lento' ? '</div>' : `${inicioHtml}</div>`)
      }, 3000)
      resposta.on('close', () => clearTimeout(espera))
    } else if (caminho === '/portal') {
      resposta.writeHead(200, { 'Content-Type': 'text/html' }).end('<title>Portal do Wi-Fi</title>')
    } else {
      resposta.writeHead(404).end()
    }
  })
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok))
  const destino = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}/lista`
  const atualizar = () => page.evaluate(async () => (await navigator.serviceWorker.getRegistration('/lista'))?.update())
  const verificarCache = (nomes: string[]) => expect.poll(async () => (await page.evaluate(() => caches.keys())).sort()).toEqual(nomes.sort())

  try {
    await page.goto(destino)
    await page.evaluate(async ([busca, listas]) => {
      await caches.open(busca)
      localStorage.setItem(listas, 'compra em andamento')
      await navigator.serviceWorker.register('/lista/sw.js', { scope: '/lista', updateViaCache: 'none' })
    }, [BUSCA, LISTAS])
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state)).toBe('activated')
    await page.evaluate(() => window.scrollTo(0, 500))
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(500)

    versao = 'v2'
    await atualizar()
    await verificarCache([BUSCA, CASCA + 'v1', CASCA + 'v2'])
    await expect(page).toHaveTitle('v1')
    expect(await page.evaluate(() => scrollY)).toBe(500)
    expect(await page.evaluate((chave) => localStorage.getItem(chave), LISTAS)).toBe('compra em andamento')
    await page.reload()
    await expect(page).toHaveTitle('v2')

    versao = 'v3'
    await atualizar()
    await verificarCache([BUSCA, CASCA + 'v2', CASCA + 'v3'])
    const novaAba = await context.newPage()
    await novaAba.goto(destino)
    await expect(novaAba).toHaveTitle('v3')
    await novaAba.close()

    versao = 'incompleta'
    quebrado = true
    await page.evaluate(async () => {
      const registro = (await navigator.serviceWorker.getRegistration('/lista'))!
      await new Promise<void>((ok) => {
        registro.addEventListener('updatefound', () => {
          const instalando = registro.installing!
          instalando.addEventListener('statechange', () => { if (instalando.state === 'redundant') ok() })
        }, { once: true })
        void registro.update()
      })
    })
    await verificarCache([BUSCA, CASCA + 'v2', CASCA + 'v3'])
    for (const falha of ['lenta', 'erro', 'corpo-lento', 'portal', 'redirect'] as const) {
      rede = falha
      const inicio = Date.now()
      await page.reload({ timeout: 10_000 })
      await expect(page).toHaveTitle('v3')
      await expect(page.locator('body')).toHaveAttribute('data-pronto', 'sim')
      expect(page.url()).toBe(destino)
      expect(Date.now() - inicio, falha).toBeLessThan(2400)
    }
    await verificarCache([BUSCA, CASCA + 'v2', CASCA + 'v3'])

    const vizinha = await context.newPage()
    const urlVizinha = new URL('/lista-vizinha', destino).href
    const respostaVizinha = await vizinha.goto(urlVizinha)
    expect(respostaVizinha?.status()).toBe(404)
    expect(respostaVizinha?.fromServiceWorker()).toBe(false)
    await context.setOffline(true)
    await expect(vizinha.goto(urlVizinha)).rejects.toThrow()
    await context.setOffline(false)
    await vizinha.close()

    await page.evaluate(async (nome) => (await caches.open(nome)).delete('/lista'), CASCA + 'v3')
    rede = 'lenta'
    await page.reload({ timeout: 10_000 })
    await expect(page).toHaveTitle('Resposta lenta da rede')
    rede = 'normal'

    ativo = false
    quebrado = false
    versao = 'desligada'
    await atualizar()
    await verificarCache([BUSCA])
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.getRegistration('/lista').then(Boolean))).toBe(false)
    await page.reload()
    await expect(page).toHaveTitle('desligada')
    expect(await page.evaluate((chave) => localStorage.getItem(chave), LISTAS)).toBe('compra em andamento')
  } finally {
    servidor.closeAllConnections()
    servidor.close()
  }
})
