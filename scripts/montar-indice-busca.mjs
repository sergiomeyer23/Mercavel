// Gera e valida public/dados/busca-indice.json a partir de src/data/{products,prices,coletas}.json.
// Sai com código 1 se qualquer item divergir da base ou se o gzip passar de 300 KB.
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { montarIndiceBusca, validarIndiceBusca } from './lib/indice-busca.mjs'
import { gravarAtomico, hashDoConteudo } from './lib/publicacao.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const DESTINO_REL = 'public/dados/busca-indice.json'

const [produtos, precos, coletas] = await Promise.all([
  readFile(join(RAIZ, 'src/data/products.json'), 'utf8').then(JSON.parse),
  readFile(join(RAIZ, 'src/data/prices.json'), 'utf8').then(JSON.parse),
  readFile(join(RAIZ, 'src/data/coletas.json'), 'utf8').then(JSON.parse),
])

const indice = montarIndiceBusca(produtos, precos, coletas)
const { problemas, stats } = validarIndiceBusca(indice, produtos, precos, coletas)

if (problemas.length > 0) {
  console.error(`índice de busca inválido (${problemas.length} problema(s)):`)
  for (const p of problemas.slice(0, 20)) console.error(`  - ${p}`)
  process.exit(1)
}

const conteudo = JSON.stringify(indice) + '\n'
await gravarAtomico(join(RAIZ, DESTINO_REL), conteudo)

// Se dados/manifesto-base.json existir, mantém o hash do índice sincronizado com a base atual.
const caminhoManifesto = join(RAIZ, 'dados/manifesto-base.json')
try {
  const manifesto = JSON.parse(await readFile(caminhoManifesto, 'utf8'))
  if (manifesto?.arquivos) {
    manifesto.arquivos[DESTINO_REL] = hashDoConteudo(conteudo)
    await gravarAtomico(caminhoManifesto, JSON.stringify(manifesto, null, 1) + '\n')
  }
} catch {
  // sem manifesto prévio (ex.: ambiente limpo)
}

console.log(
  `índice de busca ok: ${stats.produtos} produtos, ${stats.produtosComClube} com clube (${stats.ofertasClube} ofertas), ` +
    `${stats.rawKB} KB bruto, ${stats.gzipKB} KB gzip`,
)
