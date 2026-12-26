/* global self, MANIFESTO -- MANIFESTO vem do HTML final da lista no build. */

const PREFIXO = 'mercavel-lista-casca-'
const PAGINA = '/lista'
const NOME_CACHE = PREFIXO + MANIFESTO.versao
const TEMPO_REDE_MS = 3000

const cachesDaLista = async () => (await caches.keys()).filter((nome) => nome.startsWith(PREFIXO))

async function carregarCasca() {
  const recursos = [PAGINA, ...MANIFESTO.arquivos]
  const cache = await caches.open(NOME_CACHE)
  try {
    const respostas = await Promise.all(recursos.map(async (url) => {
      const resposta = await fetch(url, { cache: 'no-store', redirect: 'error' })
      const tipo = resposta.headers.get('Content-Type') ?? ''
      const tipoEsperado = url === PAGINA ? 'text/html' : url.split('?')[0].endsWith('.css') ? 'text/css' : 'javascript'
      if (resposta.status !== 200 || !tipo.includes(tipoEsperado)) throw new Error(`Casca incompleta: ${url}`)
      if (url === PAGINA) {
        const html = await resposta.clone().text()
        if (!MANIFESTO.arquivos.every((arquivo) => html.includes(`"${arquivo}"`))) {
          throw new Error('HTML de outra versão da lista.')
        }
      }
      return resposta
    }))
    // Uma escrita por vez evita que alguma termine depois da exclusão, se outra falhar.
    for (const [indice, url] of recursos.entries()) await cache.put(url, respostas[indice])
  } catch (erro) {
    await caches.delete(NOME_CACHE)
    throw erro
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

async function abrirLista(requisicao) {
  const abortar = new AbortController()
  const temporizador = setTimeout(() => abortar.abort(), TEMPO_REDE_MS)
  try {
    const resposta = await fetch(requisicao, { signal: abortar.signal, cache: 'no-store' })
    if (resposta.status < 500) return resposta
  } catch {
    // Sem rede ou fora do tempo: serve a casca salva.
  } finally {
    clearTimeout(temporizador)
  }
  const salvo = await caches.match(PAGINA, { cacheName: NOME_CACHE })
  if (!salvo) return Response.error()
  const headers = new Headers(salvo.headers)
  headers.set('Server-Timing', 'mercavel-lista-offline')
  return new Response(salvo.body, { headers })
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
  self.addEventListener('fetch', (evento) => {
    const requisicao = evento.request
    const url = new URL(requisicao.url)
    if (requisicao.method !== 'GET' || url.origin !== self.location.origin) return
    if (requisicao.mode === 'navigate' && url.pathname.replace(/\/$/, '') === PAGINA) {
      evento.respondWith(abrirLista(requisicao))
    } else if (evento.clientId && url.pathname.startsWith('/_next/static/') &&
      (requisicao.destination === 'script' || requisicao.destination === 'style')) {
      evento.respondWith(carregarArquivo(requisicao, url.pathname + url.search, evento.clientId))
    }
  })
}
