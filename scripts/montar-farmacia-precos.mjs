/**
 * Junta o que os coletores de farmacia gravaram em dados/farmacia/ e gera
 * a base da aba Medivel: src/data/farmacia-precos.json.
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
 * Idempotente: reescreve o arquivo do zero a cada rodada.
 */

import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const PASTA = join(RAIZ, 'dados/farmacia')

// so estas entram na base publicada; qualquer outro arquivo em
// dados/farmacia/ (ex.: nissei.json, se existir) e' ignorado de proposito
const PUBLICAVEIS = ['estrela.json', 'sao-joao.json', 'preco-popular.json', 'pague-menos.json']

const registros = []
const porFarmacia = {}

for (const arquivo of PUBLICAVEIS) {
  let lido
  try {
    lido = JSON.parse(await readFile(join(PASTA, arquivo), 'utf8'))
  } catch {
    console.warn(`  aviso: ${arquivo} nao encontrado, pulando`)
    continue
  }
  const dataColeta = String(lido.coletadoEm ?? '').slice(0, 10)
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
  porFarmacia[lido.farmacia] = validos
  console.log(`  ${lido.farmacia}: ${validos} precos`)
}

registros.sort((a, b) => a.farmacia.localeCompare(b.farmacia, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'))

const destino = join(RAIZ, 'src/data')
await mkdir(destino, { recursive: true })
await writeFile(join(destino, 'farmacia-precos.json'), JSON.stringify(registros, null, 2) + '\n')

const comEan = registros.filter((r) => r.ean).length
console.log(`farmacia-precos.json: ${registros.length} precos (${comEan} com EAN)`)
console.log('por farmacia:', porFarmacia)
