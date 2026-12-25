/**
 * Junta a carne vendida por quilo de dados/catalogo/ e gera src/data/carnes.json (roda depois do varrer).
 * Sem nenhuma carne na coleta, mantem o arquivo anterior.
 */
import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { montarCortes } from './lib/carnes.mjs'
import { arquivoVencido, lerArquivoDoCatalogo } from './lib/leitura.mjs'
import { ORDEM_DOS_MERCADOS } from './lib/mercados.mjs'
import { ARQUIVO, itensDoCatalogo, lerArquivo } from './lib/muffatao.mjs'
import { gravarAtomico } from './lib/publicacao.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const agora = new Date()
const itens = {}
const coletas = {}

for (const mercado of ORDEM_DOS_MERCADOS) {
  const pasta = join(RAIZ, 'dados/catalogo', mercado)
  itens[mercado] = []
  for (const arquivo of (await readdir(pasta).catch(() => [])).filter((a) => a.endsWith('.json'))) {
    let lido
    try {
      lido = lerArquivoDoCatalogo(await readFile(join(pasta, arquivo), 'utf8'))
    } catch (erro) {
      console.warn(`  aviso: ${mercado}/${arquivo} ignorado: ${erro.message}`)
      continue
    }
    if (arquivoVencido(lido.coletadoEm, agora)) continue
    itens[mercado].push(...lido.itens)
    if (!(coletas[mercado] >= lido.coletadoEm)) coletas[mercado] = lido.coletadoEm
  }
}

// o Muffatão tem leitura própria; sem ela, ou vencida, só ele fica de fora
try {
  const lidos = itensDoCatalogo(lerArquivo(await readFile(join(RAIZ, ARQUIVO), 'utf8')), agora).filter((i) => !i.vencido)
  itens.muffatao = lidos
  if (lidos.length > 0) coletas.muffatao = lidos.map((i) => i.lidoEm).sort().at(-1)
} catch (erro) {
  console.warn(`::warning title=Muffatão::ficou fora das carnes: ${erro.message}`)
}

const cortes = montarCortes(itens)
if (cortes.length === 0) {
  console.warn('::warning title=Carnes::nenhuma carne por quilo na coleta; mantido o arquivo anterior')
} else {
  await gravarAtomico(join(RAIZ, 'src/data/carnes.json'), JSON.stringify({ coletas, cortes }) + '\n')
  console.log(`carnes: ${cortes.length} cortes, ${cortes.reduce((s, c) => s + c.ofertas.length, 0)} precos por quilo`)
}
