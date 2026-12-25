import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LIMITES_COMPRA } from './tipos'

// Garante paridade entre os limites validados no cliente (`src/gondola/tipos.ts`)
// e o SQL de produção (`supabase/schema.sql`), além de travar a privacidade RLS:
// nenhuma política ou GRANT pode liberar SELECT/UPDATE/DELETE para `anon` nas tabelas novas.
const sql = readFileSync(join(process.cwd(), 'supabase/schema.sql'), 'utf8')
const secaoCompras = sql.slice(sql.indexOf('create table if not exists compras_fechadas'))

describe('paridade SQL e segurança RLS de compras_fechadas', () => {
  it('cria as tabelas, a RPC idempotente e a view exclusiva do Sérgio', () => {
    expect(secaoCompras).toContain('create table if not exists compras_fechadas')
    expect(secaoCompras).toContain('create table if not exists compras_fechadas_itens')
    expect(secaoCompras).toContain('client_uuid       uuid not null unique')
    expect(secaoCompras).toContain('create or replace function registrar_compra_fechada')
    expect(secaoCompras).toContain('on conflict (client_uuid) do nothing')
    expect(secaoCompras).toContain('create or replace view v_divergencias_mercados')
  })

  it('espelha os limites numéricos de LIMITES_COMPRA', () => {
    expect(secaoCompras).toContain(`between 1 and ${LIMITES_COMPRA.maxIdAnonimo}`)
    expect(secaoCompras).toContain(`between 1 and ${LIMITES_COMPRA.maxMercadoNome}`)
    expect(secaoCompras).toContain(`between 1 and ${LIMITES_COMPRA.maxNomeItem}`)
    expect(secaoCompras).toContain(`between 1 and ${LIMITES_COMPRA.maxItens}`)
    expect(secaoCompras).toContain(`quantidade <= ${LIMITES_COMPRA.maxQuantidade}`)
    expect(secaoCompras).toContain(`preco_gondola <= ${LIMITES_COMPRA.maxPreco}`)
    expect(secaoCompras).toContain(`preco_caixa <= ${LIMITES_COMPRA.maxPreco}`)
    expect(secaoCompras).toContain(`total_gondola <= ${LIMITES_COMPRA.maxTotal}`)
  })

  it('habilita RLS e bloqueia SELECT, UPDATE e DELETE para anon/authenticated', () => {
    expect(secaoCompras).toContain('alter table compras_fechadas enable row level security;')
    expect(secaoCompras).toContain('alter table compras_fechadas_itens enable row level security;')
    expect(secaoCompras).toContain('revoke all on compras_fechadas from anon, authenticated;')
    expect(secaoCompras).toContain('revoke all on compras_fechadas_itens from anon, authenticated;')
    expect(secaoCompras).toContain('grant insert on compras_fechadas to anon, authenticated;')
    expect(secaoCompras).toContain('grant insert on compras_fechadas_itens to anon, authenticated;')
    expect(secaoCompras).toContain('revoke all on v_divergencias_mercados from anon, authenticated;')

    // Nenhuma política de leitura, atualização ou exclusão pública nas novas tabelas
    expect(secaoCompras).not.toMatch(/for\s+(select|update|delete|all)\b/i)
    expect(secaoCompras).not.toMatch(/grant\s+[^;]*\b(select|update|delete)\b[^;]*on\s+(compras_fechadas|compras_fechadas_itens|v_divergencias_mercados)/i)
  })
})
