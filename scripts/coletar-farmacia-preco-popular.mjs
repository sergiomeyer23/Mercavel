/**
 * Coleta o catalogo da Farmacia Preco Popular (Cascavel/PR) e grava
 * dados/farmacia/preco-popular.json.
 *
 *   node scripts/coletar-farmacia-preco-popular.mjs [--limite <n>]   (n categorias, pra teste)
 *
 * A loja e' VTEX e o coletor reusa o cliente de scripts/lib/vtex.mjs, o
 * mesmo dos mercados: le a arvore de categorias, planeja as categorias que
 * cabem numa consulta e varre cada uma pela API publica de catalogo.
 *
 * O preco do catalogo ja e' o preco de Cascavel: validado em 2026-12-07 com
 * a simulacao de carrinho no CEP 85810-000 (ex.: SKU 1795, Dipirona Medley
 * Gotas 20ml: R$ 9,33 no catalogo e R$ 9,33 na simulacao, disponivel). Por
 * isso nao roda simulacao por item como Festval/Atacadao.
 *
 * So entra produto com preco > 0 e disponivel; o EAN entra quando a loja
 * informa um valido (codigos internos curtos sao descartados, o item continua sem EAN).
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { criarClienteVtex } from './lib/vtex.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const FARMACIA = { base: 'https://www.precopopular.com.br', site: 'https://www.precopopular.com.br' }

const argumentos = process.argv.slice(2)
const valorDe = (nome) => {
  const posicao = argumentos.indexOf(`--${nome}`)
  return posicao >= 0 ? argumentos[posicao + 1] : undefined
}
const limiteDeCategorias = Number(valorDe('limite') ?? Infinity)

const vtex = criarClienteVtex(FARMACIA)
const coletadoEm = new Date().toISOString()

console.log('preco-popular: lendo a arvore de categorias...')
const categorias = []
for (const departamento of await vtex.arvoreDeCategorias()) {
  categorias.push(...(await vtex.planejar(departamento)))
}
console.log(`preco-popular: ${categorias.length} categorias, ${categorias.reduce((soma, c) => soma + c.n, 0)} produtos`)

const itens = []
const eansVistos = new Set()
let gravadas = 0
let falhas = 0

for (const categoria of categorias) {
  if (gravadas >= limiteDeCategorias) break
  const nome = categoria.caminho.join(' > ')
  try {
    const lidos = await vtex.varrerCategoria(categoria.ids)
    let novos = 0
    for (const item of lidos) {
      // EAN curto (< 8 digitos) e' codigo interno da loja com zeros a esquerda
      // (o normalizador do lib/vtex.mjs tira os zeros e deixa passar): o item
      // continua, sem EAN, em vez de ser descartado
      const ean = item.ean && item.ean.length >= 8 ? item.ean : null
      if (!(item.preco > 0) || !item.disponivel) continue
      if (ean && eansVistos.has(ean)) continue
      if (ean) eansVistos.add(ean)
      itens.push({
        ...(ean ? { ean } : {}),
        nome: item.nome,
        marca: item.marca ?? '',
        preco: item.preco,
        link: item.link ?? null,  // o lib/vtex.mjs ja devolve a URL absoluta
      })
      novos++
    }
    gravadas++
    console.log(`  ${nome}: ${lidos.length} lidos, ${novos} novos`)
  } catch (erro) {
    falhas++
    console.error(`  falhou "${nome}": ${erro.message}`)
  }
}

const pasta = join(RAIZ, 'dados/farmacia')
await mkdir(pasta, { recursive: true })
await writeFile(
  join(pasta, 'preco-popular.json'),
  JSON.stringify({ farmacia: 'Preço Popular', site: FARMACIA.site, coletadoEm, itens }, null, 2) + '\n',
)
console.log(`preco-popular: ${gravadas} categorias gravadas, ${itens.length} itens`)

if (gravadas === 0 && categorias.length > 0) {
  console.error('preco-popular: nada coletado')
  process.exit(1)
}
if (falhas > 0) console.warn(`preco-popular: ${falhas} de ${categorias.length} categorias falharam`)
