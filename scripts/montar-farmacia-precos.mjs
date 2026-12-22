/**
 * Junta o que os coletores de farmacia gravaram em dados/farmacia/ e gera
 * a base da aba Medivel: 4 arquivos em src/data/, um por farmacia —
 * farmacia-precos-estrela.json, -sao-joao.json, -preco-popular.json e
 * -pague-menos.json.
 *
 *   node scripts/montar-farmacia-precos.mjs
 *
 * Formato final (um registro por linha de preco):
 *   { "ean": "...", "nome": "...", "marca": "...", "farmacia": "Nissei",
 *     "preco": 12.9, "dataColeta": "2026-12-07" }
 *
 * - `ean` so entra quando a loja informou (Estrela, Sao Joao, Preco
 *   Popular e Pague Menos informam; Nissei nao informa na API de busca).
 * - `preco` e' numero, `dataColeta` e' a data da coleta (AAAA-MM-DD).
 * - So entram farmacias com cobertura confiavel: o arquivo
 *   dados/farmacia/nissei.json nem e' lido aqui — a Nissei esta fora ate
 *   que o preco por filial de Cascavel possa ser fixado (ver COBERTURA.md).
 *   Drogasil e Panvel tambem ficam fora (WAF bloqueia a coleta).
 *
 * Por que 4 arquivos e minificados, e nao um unico pretty: o arquivo unico
 * tinha 15,5 MB e nao sobe pela API do GitHub (HTTP 413); dividido, o maior
 * arquivo fica em ~4,5 MB e cada um sobe separado. A rota
 * /api/medivel-precos le os 4 (a lista espelha PUBLICAVEIS abaixo).
 *
 * Idempotente: reescreve os arquivos do zero a cada rodada.
 */

import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { quedaSuspeita } from './lib/publicacao.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const PASTA = join(RAIZ, 'dados/farmacia')

// so estas entram na base publicada; qualquer outro arquivo em
// dados/farmacia/ (ex.: nissei.json, se existir) e' ignorado de proposito.
// o slug de cada uma vira o nome do arquivo de saida:
// farmacia-precos-<slug>.json
const PUBLICAVEIS = ['estrela.json', 'sao-joao.json', 'preco-popular.json', 'pague-menos.json']

const porArquivo = {}
const porFarmacia = {}

for (const arquivo of PUBLICAVEIS) {
  const slug = arquivo.replace(/\.json$/, '')
  let lido
  try {
    lido = JSON.parse(await readFile(join(PASTA, arquivo), 'utf8'))
  } catch {
    console.warn(`  aviso: ${arquivo} nao encontrado, pulando`)
    continue
  }
  const dataColeta = String(lido.coletadoEm ?? '').slice(0, 10)
  const registros = []
  let validos = 0
  for (const item of lido.itens ?? []) {
    const preco = Number(item.preco)
    const nome = String(item.nome ?? '').trim()
    if (!(preco > 0) || !nome || !/^\d{4}-\d{2}-\d{2}$/.test(dataColeta)) continue
    const registro = { nome, marca: String(item.marca ?? ''), farmacia: lido.farmacia, preco, dataColeta }
    // EAN curto (< 8 digitos) e' codigo interno da loja com zeros a esquerda
    // (o normalizador do lib/vtex.mjs tira os zeros e deixa passar); nao publica
    if (item.ean && /^\d{8,14}$/.test(String(item.ean))) registro.ean = String(item.ean)
    // ean primeiro, na ordem do formato combinado
    registros.push({
      ...(registro.ean ? { ean: registro.ean } : {}),
      nome: registro.nome,
      marca: registro.marca,
      farmacia: registro.farmacia,
      preco: registro.preco,
      dataColeta: registro.dataColeta,
    })
    validos++
  }
  registros.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  porArquivo[slug] = registros
  porFarmacia[lido.farmacia] = validos
  console.log(`  ${lido.farmacia}: ${validos} precos`)
}

const destino = join(RAIZ, 'src/data')
await mkdir(destino, { recursive: true })
let total = 0
let comEan = 0
for (const [slug, registros] of Object.entries(porArquivo)) {
  const caminho = join(destino, `farmacia-precos-${slug}.json`)
  const antes = await readFile(caminho, 'utf8').then((texto) => JSON.parse(texto).length, () => 0)
  if (quedaSuspeita(antes, registros.length)) {
    console.error(`  ${slug}: ${registros.length} precos contra ${antes} publicados; mantive a base anterior`)
    process.exitCode = 1
    continue
  }
  await writeFile(caminho, JSON.stringify(registros) + '\n')
  const bytes = (await stat(caminho)).size
  console.log(`  farmacia-precos-${slug}.json: ${registros.length} precos, ${(bytes / 1024 / 1024).toFixed(2)} MB`)
  total += registros.length
  comEan += registros.filter((r) => r.ean).length
}

console.log(`total: ${total} precos (${comEan} com EAN)`)
console.log('por farmacia:', porFarmacia)
