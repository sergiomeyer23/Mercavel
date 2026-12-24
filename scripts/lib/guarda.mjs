// Trava por mercado: leitura que perde muito do que estava a venda nao substitui a ultima boa.
// A ultima boa sao os arquivos herdados do cache, com a data real; passados VALIDADE_DIAS o varrer os apaga.
import { readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { lerArquivoDoCatalogo } from './leitura.mjs'
import { gravarAtomico } from './publicacao.mjs'
import { QUEDA_MAXIMA } from './qualidade.mjs'

/** Map arquivo -> texto dos .json da pasta. */
export async function retratoDaPasta(pasta) {
  const arquivos = (await readdir(pasta)).filter((a) => a.endsWith('.json'))
  return new Map(await Promise.all(arquivos.map(async (a) => [a, await readFile(join(pasta, a), 'utf8')])))
}

function itensAVenda(retrato) {
  let total = 0
  for (const texto of retrato.values()) {
    try {
      total += lerArquivoDoCatalogo(texto).itens.filter((i) => i.disponivel && i.preco > 0).length
    } catch {
      // arquivo ilegivel nao conta
    }
  }
  return total
}

/** Se o que esta a venda caiu demais em relacao a `anterior` (mais de 30%, a mesma regua da trava geral:
 * estoque nao varia isso de um dia pro outro), devolve a pasta ao que era. */
export async function manterUltimaBoa(pasta, anterior) {
  const atual = await retratoDaPasta(pasta)
  const antes = itensAVenda(anterior)
  const depois = itensAVenda(atual)
  const caiu = depois < antes * QUEDA_MAXIMA
  if (caiu) {
    for (const arquivo of atual.keys()) if (!anterior.has(arquivo)) await rm(join(pasta, arquivo))
    for (const [arquivo, texto] of anterior) await gravarAtomico(join(pasta, arquivo), texto)
  }
  return { antes, depois, caiu }
}
