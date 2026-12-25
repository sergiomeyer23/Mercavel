/**
 * Leitura diária do Muffatão: relê o que o site compara e 1/7 do resto, e grava dados/muffatao.json
 * (última leitura boa) e dados/muffatao-resumo.json. Não monta a base: o "Coletar preços" lê o arquivo.
 *
 * Se a loja recusar (403, captcha, 429 persistente...), para e não lê de novo até alguém liberar
 * rodando com MUFFATAO_RETOMAR=1.
 */
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ARQUIVO, escreverArquivo, lerArquivo, lerLoja, RESUMO } from './lib/muffatao.mjs'
import { gravarAtomico } from './lib/publicacao.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const json = async (caminho, padrao) => readFile(join(RAIZ, caminho), 'utf8').then(JSON.parse, () => padrao)

const historico = await json(RESUMO, { execucoes: [] })
const bloqueio = historico.execucoes.at(-1)?.bloqueio
if (bloqueio && process.env.MUFFATAO_RETOMAR !== '1') {
  console.error(`::error title=Muffatão::leitura suspensa desde a recusa (${bloqueio}). Só volta depois de alguém liberar.`)
  process.exit(1)
}

// sem a última leitura boa não dá pra planejar nem comparar: melhor parar do que reler tudo de uma vez
const anteriores = lerArquivo(await readFile(join(RAIZ, ARQUIVO), 'utf8'))
const doSite = [
  ...(await json('src/data/prices.json', [])).filter((p) => p.m === 'muffatao').map((p) => `https://muffataosupermercado.instabuy.com.br${p.l}`),
  ...(await json('src/data/carnes.json', { cortes: [] })).cortes.flatMap((c) => c.ofertas.filter((o) => o.mercado === 'muffatao').map((o) => o.link)),
]
// se ele saiu do site (leitura vencida), a base não diz mais o que comparar: vale a última lista, senão só voltaria 1/7 por dia
historico.comparados = doSite.length ? doSite : (historico.comparados ?? [])
const comparados = new Set(historico.comparados)

// 2h30 por dia; o job tem folga por cima disso
const { itens, resumo } = await lerLoja({ anteriores, comparados, prazoMs: 150 * 60 * 1000 })

if (itens) await gravarAtomico(join(RAIZ, ARQUIVO), escreverArquivo(itens))
historico.execucoes = [...historico.execucoes, resumo].slice(-30)
await gravarAtomico(join(RAIZ, RESUMO), JSON.stringify(historico, null, 1) + '\n')
console.log(resumo)
if (!itens) {
  console.error(`::error title=Muffatão::leitura não gravada, vale a anterior: ${resumo.parada}`)
  process.exit(1)
}
