import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAVI_LIMITES } from './contratos'
import { INTENCOES_MAVI } from './classificador-intencao'

// Limite e intenção existem em TypeScript e no check do banco. Se divergirem, a
// inserção falha calada (só console.error) e o dataset perde linha sem ninguém ver.
const sql = readFileSync(join(process.cwd(), 'supabase/schema.sql'), 'utf8')
const secao = sql.slice(sql.indexOf('create table if not exists mavi_conversas'))

describe('schema.sql: mavi_conversas', () => {
  it('aceita a maior mensagem que a rota aceita', () => {
    expect(secao).toContain(`char_length(mensagem) between 1 and ${MAVI_LIMITES.mensagemCaracteres}`)
  })

  it('aceita todas as intenções do motor', () => {
    expect(secao).toContain(`intencao in (${INTENCOES_MAVI.map((i) => `'${i}'`).join(', ')})`)
  })

  it('RLS ligado, com política só de inserção', () => {
    expect(secao).toContain('alter table mavi_conversas enable row level security;')
    expect(secao).toContain('revoke all on mavi_conversas from anon, authenticated;')
    const politicas = [...secao.matchAll(/create policy "[^"]+" on mavi_conversas\s+for (\w+)/g)]
    expect(politicas.map(([, comando]) => comando)).toEqual(['insert'])
    expect(secao).not.toMatch(/^grant select/m)
  })
})
