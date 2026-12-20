// Roda o matcher contra o conjunto de ouro (dados/avaliacao-pareamento.json) e
// imprime precisao/revocacao. Uso: npm run avaliar
// Sai com erro se algum par casar errado (falso positivo e' o erro caro) ou se a
// revocacao cair abaixo do piso — assim o CI segura regressao do matcher.
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { avaliarPares } from './lib/avaliacao.mjs'

const PISO_REVOCACAO = 0.9

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const pares = JSON.parse(await readFile(join(RAIZ, 'dados/avaliacao-pareamento.json'), 'utf8'))
const r = avaliarPares(pares)
const pct = (x) => `${(x * 100).toFixed(1)}%`

console.log(`pares rotulados: ${r.total} (mesmo produto: ${r.vp + r.fn}, diferentes: ${r.fp + r.vn})`)
console.log(`casou certo: ${r.vp}, casou errado: ${r.fp}, nao casou (era o mesmo): ${r.fn}, nao casou certo: ${r.vn}`)
console.log(`precisao: ${pct(r.precisao)}, revocacao: ${pct(r.revocacao)}, F1: ${pct(r.f1)}`)
for (const erro of r.erros) {
  console.log(`  ${erro.tipo}: "${erro.a.nome}" x "${erro.b.nome}" (${erro.motivo})`)
}

if (r.fp > 0 || r.revocacao < PISO_REVOCACAO) {
  console.error(`avaliacao reprovada: falso positivo = ${r.fp}, revocacao ${pct(r.revocacao)} (piso ${pct(PISO_REVOCACAO)})`)
  process.exit(1)
}
