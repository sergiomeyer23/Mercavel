// Imprime o relatorio de qualidade da base publicada. Uso:
//   npm run qualidade          resumo legivel; sai com erro se houver alerta
//   npm run qualidade -- --json  o relatorio inteiro em JSON (pra script/CI)
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { analisarBase } from './lib/relatorio-qualidade.mjs'
import { problemasDoManifesto } from './lib/publicacao.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const ler = async (caminho) => JSON.parse(await readFile(join(RAIZ, caminho), 'utf8'))

const relatorio = analisarBase({
  produtos: await ler('src/data/products.json'),
  precos: await ler('src/data/prices.json'),
  coletas: await ler('src/data/coletas.json'),
})

// integridade da publicacao: manifesto (gravado por ultimo pelo montar) x arquivos
// atuais. Sem manifesto ainda (base anterior a esta mudanca), nao alerta.
const manifesto = await ler('dados/manifesto-base.json').catch(() => null)
if (manifesto) {
  const conteudos = {}
  for (const caminho of Object.keys(manifesto.arquivos ?? {})) {
    conteudos[caminho] = await readFile(join(RAIZ, caminho), 'utf8').catch(() => undefined)
  }
  relatorio.alertas.push(...problemasDoManifesto(manifesto, conteudos))
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(relatorio, null, 1))
} else {
  console.log(`produtos: ${relatorio.produtos}, precos com estoque: ${relatorio.precosComEstoque}`)
  console.log('precos por mercado:', relatorio.precosPorMercado)
  console.log('mercados por produto:', relatorio.mercadosPorProduto)
  console.log(`idade das coletas (h):`, relatorio.idadeColetasHoras)
  console.log(
    `sem marca: ${relatorio.semMarca}, sem foto: ${relatorio.semFoto}, sem categoria: ${relatorio.semCategoria}, ` +
      `descricao com entidade HTML: ${relatorio.descricaoComEntidadeHtml}, duplicados exatos: ${relatorio.duplicadosExatos}`,
  )
  console.log(`\nspreads suspeitos (maior >= 2x menor): ${relatorio.spreadsSuspeitos.length}`)
  for (const s of relatorio.spreadsSuspeitos.slice(0, 10)) {
    console.log(`  ${s.razao.toFixed(2)}x  R$ ${s.menor} -> R$ ${s.maior}  ${s.nome}`)
  }
  if (relatorio.alertas.length > 0) console.log('\nALERTAS:\n' + relatorio.alertas.map((a) => `  - ${a}`).join('\n'))
}

if (relatorio.alertas.length > 0) process.exit(1)
