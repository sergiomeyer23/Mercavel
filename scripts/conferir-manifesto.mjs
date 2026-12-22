// Sai com erro se a base publicada nao bate com dados/manifesto-base.json (ou se nao ha manifesto).
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { problemasDaPublicacao } from './lib/publicacao.mjs'

const problemas = await problemasDaPublicacao(join(dirname(fileURLToPath(import.meta.url)), '..'))
if (problemas.length > 0) {
  console.error(problemas.join('\n'))
  process.exit(1)
}
console.log('manifesto confere')
