/* global self, MANIFESTO -- MANIFESTO vem do HTML final da lista no build. */

const PREFIXO = 'mercavel-lista-casca-'
const PAGINA = '/lista'
const NOME_CACHE = PREFIXO + MANIFESTO.versao
const TEMPO_REDE_COM_CASCA_MS = 1000
const RECURSOS = [PAGINA, ...MANIFESTO.arquivos]
const URLS_DA_CASCA = RECURSOS.map((url) => new URL(url, self.location.origin).href)
const MARCADOR_LISTA = '<div data-mercavel-pagina="lista">'
let recuperacao
let proximaRecuperacao = 0

const cachesDaLista = async () => (await caches.keys()).filter((nome) => nome.startsWith(PREFIXO))

async function carregarCasca() {
  const cache = await caches.open(NOME_CACHE)
  const abortar = new AbortController()
  const temporizador = setTimeout(() => abortar.abort(), 15000)
  try {
    const respostas = await Promise.all(RECURSOS.map(async (url) => {
      const resposta = await fetch(url, { cache: 'no-store', redirect: 'error', signal: abortar.signal })
      const tipo = resposta.headers.get('Content-Type') ?? ''
      const tipoEsperado = url === PAGINA ? 'text/html' : url.split('?')[0].endsWith('.css') ? 'text/css' : 'javascript'
      if (resposta.status !== 200 || !tipo.includes(tipoEsperado)) throw new Error(`Casca incompleta: ${url}`)
      if (url === PAGINA) {
        const html = await resposta.clone().text()
        if (!html.includes(MARCADOR_LISTA) || !MANIFESTO.arquivos.every((arquivo) => html.includes(`"${arquivo}"`))) {
          throw new Error('HTML de outra versão da lista.')
        }
      }
      return resposta
    }))
    // Uma escrita por vez evita que alguma termine depois da exclusão, se outra falhar.
    for (const [indice, url] of RECURSOS.entries()) await cache.put(url, respostas[indice])
  } catch (erro) {
    abortar.abort()
    await caches.delete(NOME_CACHE)
    throw erro
  } finally {
    clearTimeout(temporizador)
  }
}

self.addEventListener('install', (evento) => {
  evento.waitUntil((async () => {
    if (MANIFESTO.ativo) await carregarCasca()
    // Ativar não recarrega a aba. Os arquivos da versão anterior continuam acessíveis.
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    const nomes = await cachesDaLista()
    const anterior = nomes.filter((nome) => nome !== NOME_CACHE).at(-1)
    await Promise.all(nomes
      .filter((nome) => !MANIFESTO.ativo || (nome !== NOME_CACHE && nome !== anterior))
      .map((nome) => caches.delete(nome)))
    if (MANIFESTO.ativo) await self.clients.claim()
    else await self.registration.unregister()
  })())
})

async function cascaCompleta() {
  if (recuperacao || !await caches.has(NOME_CACHE)) return false
  const cache = await caches.open(NOME_CACHE)
  const guardados = new Set((await cache.keys()).map(({ url }) => url))
  return !recuperacao && URLS_DA_CASCA.every((url) => guardados.has(url))
}

async function conferirCasca(evento) {
  const pronta = await cascaCompleta()
  evento.ports[0].postMessage(pronta)
  if (pronta || recuperacao || !evento.data.online || Date.now() < proximaRecuperacao) return

  recuperacao = carregarCasca().catch(() => {}).finally(() => {
    recuperacao = undefined
    proximaRecuperacao = Date.now() + 15000
  })
  await recuperacao
}

async function abrirLista(requisicao) {
  const salvo = await caches.match(PAGINA, { cacheName: NOME_CACHE }).catch(() => undefined)
  const abortar = new AbortController()
  const temporizador = salvo ? setTimeout(() => abortar.abort(), TEMPO_REDE_COM_CASCA_MS) : undefined
  try {
    const resposta = await fetch(requisicao, { signal: abortar.signal, cache: 'no-store', redirect: 'error' })
    if (resposta.status === 200 && resposta.headers.get('Content-Type')?.includes('text/html')) {
      const html = await resposta.clone().text()
      if (html.includes(MARCADOR_LISTA)) return resposta
    }
    void resposta.body?.cancel().catch(() => {})
  } catch {
    // Sem rede ou fora do tempo: serve a casca salva.
  } finally {
    clearTimeout(temporizador)
  }
  return salvo ?? Response.error()
}

async function carregarArquivo(requisicao, url, clienteId) {
  const cliente = await self.clients.get(clienteId)
  if (cliente && new URL(cliente.url).pathname.replace(/\/$/, '') === PAGINA) {
    // Só URLs exatas, com hash do build. Nenhuma resposta é adicionada em tempo de navegação.
    for (const cacheName of (await cachesDaLista()).reverse()) {
      const salvo = await caches.match(url, { cacheName })
      if (salvo) return salvo
    }
  }
  return fetch(requisicao)
}

if (MANIFESTO.ativo) {
  self.addEventListener('message', (evento) => {
    if (evento.data?.tipo !== 'conferir-casca-lista' || !evento.ports[0] || !evento.source?.url) return
    const origem = new URL(evento.source.url)
    if (origem.origin !== self.location.origin || origem.pathname.replace(/\/$/, '') !== PAGINA) return
    evento.waitUntil(conferirCasca(evento).catch(() => evento.ports[0].postMessage(false)))
  })

  self.addEventListener('fetch', (evento) => {
    const requisicao = evento.request
    const url = new URL(requisicao.url)
    if (requisicao.method !== 'GET' || url.origin !== self.location.origin) return
    if (requisicao.mode === 'navigate' && url.pathname === `${PAGINA}/`) {
      url.pathname = PAGINA
      evento.respondWith(Response.redirect(url, 308))
    } else if (requisicao.mode === 'navigate' && url.pathname === PAGINA) {
      evento.respondWith(abrirLista(requisicao))
    } else if (evento.clientId && url.pathname.startsWith('/_next/static/') &&
      (requisicao.destination === 'script' || requisicao.destination === 'style')) {
      evento.respondWith(carregarArquivo(requisicao, url.pathname + url.search, evento.clientId))
    }
  })
}
