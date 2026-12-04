/**
 * Monta src/data/historico/*.json a partir das coletas que ja estao no git (cada commit da coleta
 * diaria guarda o prices.json daquele dia). Serve pra comecar o historico com dados reais;
 * depois disso o montar-base atualiza o arquivo sozinho a cada coleta.
 *
 *   node scripts/historico-do-git.mjs            (ultimos 30 dias)
 *   node scripts/historico-do-git.mjs --dias 45
 *
 * A data de cada preco vem do coletas.json do commit; nos commits antigos, que ainda nao tinham esse
 * arquivo, vem do campo "d" de cada preco e, na falta dele, da data do commit.
 */

import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  DIAS_DO_HISTORICO,
  diaDeBrasilia,
  gravarHistorico,
  manterProdutos,
  podarHistorico,
  registrarColeta,
  somarDias,
} from './lib/historico.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const i = process.argv.indexOf('--dias')
const dias = i > 0 ? Number(process.argv[i + 1]) : DIAS_DO_HISTORICO
if (!(dias >= 1)) throw new Error('--dias precisa ser um numero >= 1')

const git = (...args) =>
  execFileSync('git', args, {
    cwd: RAIZ,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  })
const lerNoCommit = (hash, arquivo) => {
  try {
    return JSON.parse(git('show', `${hash}:${arquivo}`))
  } catch {
    return null
  }
}

const hoje = diaDeBrasilia(new Date().toISOString())
// um dia a mais pra trazer o preco que valia no comeco da janela
const desde = somarDias(hoje, -dias)
const commits = git('log', '--reverse', `--since=${desde}T00:00:00-03:00`, '--format=%H %cI', '--', 'src/data/prices.json')
  .trim()
  .split('\n')
  .filter(Boolean)
  .map((linha) => {
    const [hash, data] = linha.split(' ')
    return { hash, data }
  })

let historico = {}
let usados = 0
for (const { hash, data } of commits) {
  const precos = lerNoCommit(hash, 'src/data/prices.json')
  if (!Array.isArray(precos)) continue
  let coletas = lerNoCommit(hash, 'src/data/coletas.json')
  if (!coletas || typeof coletas !== 'object') {
    coletas = {}
    for (const p of precos) {
      const quando = p.d ?? data
      if (!(coletas[p.m] >= quando)) coletas[p.m] = quando
    }
  }
  historico = registrarColeta(historico, precos, coletas)
  usados++
}

const ultimo = Object.values(historico)
  .flatMap((mercados) => Object.values(mercados).flatMap((serie) => serie.map((ponto) => ponto[0])))
  .sort()
  .at(-1)
historico = ultimo ? podarHistorico(historico, ultimo, dias) : {}
// so os produtos da base atual (os outros nao tem pagina no site)
const produtosAtuais = JSON.parse(await readFile(join(RAIZ, 'src/data/products.json'), 'utf8'))
historico = manterProdutos(
  historico,
  produtosAtuais.map((p) => p.id),
)

await gravarHistorico(join(RAIZ, 'src/data/historico'), historico)
const series = Object.values(historico).reduce((n, mercados) => n + Object.keys(mercados).length, 0)
console.log(`${usados} coletas lidas do git, ${Object.keys(historico).length} produtos, ${series} series, ate ${ultimo}`)
