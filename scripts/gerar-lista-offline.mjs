import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const html = await readFile('.next/server/app/lista.html', 'utf8')
const template = await readFile('scripts/lista-sw.js', 'utf8')
const arquivos = [...new Set(
  [...html.matchAll(/\b(?:src|href)="(\/_next\/static\/[\w./-]+\.(?:css|js)(?:\?dpl=[\w.-]+)?)"/g)]
    .map(([, url]) => url),
)]
if (!arquivos.some((url) => url.split('?')[0].endsWith('.css')) ||
    !arquivos.some((url) => url.split('?')[0].endsWith('.js'))) {
  throw new Error('Casca de /lista sem CSS ou JS no HTML final.')
}

const medidas = await Promise.all(arquivos.map(async (url) => {
  const arquivo = await readFile(`.next${url.split('?')[0].slice('/_next'.length)}`)
  return { url, bytes: arquivo.length, gzip: gzipSync(arquivo).length }
}))
medidas.unshift({ url: '/lista', bytes: Buffer.byteLength(html), gzip: gzipSync(html).length })
const gzip = medidas.reduce((soma, item) => soma + item.gzip, 0)
const limiteGzip = 500_000
const ativo = process.env.MERCAVEL_LISTA_OFFLINE !== '0'
const versao = createHash('sha256').update(html).update(template).digest('hex').slice(0, 20)

await writeFile('.next/lista-offline.json', JSON.stringify({ ativo, versao, gzip, limiteGzip, medidas }, null, 2))
console.log(`Casca de /lista: ${gzip} bytes gzip, ${medidas.length} arquivos (teto: ${limiteGzip}).`)
if (gzip > limiteGzip) {
  const aviso = 'Casca de /lista maior que 500 KB gzip. Revise os arquivos antes de habilitar o pré-cache.'
  if (ativo) throw new Error(aviso)
  console.warn(aviso)
}

await mkdir('public/lista', { recursive: true })
await writeFile('public/lista/sw.js', `const MANIFESTO = ${JSON.stringify({ ativo, versao, arquivos })};\n${template}`)
