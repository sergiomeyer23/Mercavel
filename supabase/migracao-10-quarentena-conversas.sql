-- ============================================================================
-- Migração 10 — Quarentena do registro de conversas da Mavi
-- Mesmo conteúdo da seção 10 de supabase/schema.sql. Idempotente: pode rodar
-- de novo sem efeito. Aplicar no SQL Editor do projeto Mercavel.
--
-- Funil: coleta tudo -> quarentena (revisao='pendente') -> filtro automático
-- -> revisão do Sérgio -> só 'aprovada' vira dataset de treino.
-- Guia: src/mavi/REGISTRO-CONVERSAS.md.
--
-- `revisao` e `motivo_filtro` NÃO entram na grant de inserção da seção 9
-- (a grant é por coluna): quem insere pela chave pública não escolhe o estado
-- da fila. O filtro do servidor (src/mavi/filtro-registro.ts) registra o
-- veredito dentro de `desfecho.filtro`, e a trigger abaixo promove o veredito
-- para as colunas protegidas.
-- ============================================================================
alter table mavi_conversas
  add column if not exists revisao text not null default 'pendente'
    check (revisao in ('pendente', 'aprovada', 'descartada', 'filtrada')),
  add column if not exists motivo_filtro text
    check (motivo_filtro is null or char_length(motivo_filtro) <= 300);

-- Fila de revisão: só as pendentes, da mais antiga para a mais nova.
create index if not exists mavi_conversas_fila_revisao
  on mavi_conversas (criado_em) where revisao = 'pendente';

-- Reforço explícito: as colunas novas nunca são graváveis pela chave pública.
revoke insert (revisao, motivo_filtro) on mavi_conversas from anon, authenticated;
revoke update (revisao, motivo_filtro) on mavi_conversas from anon, authenticated;

create or replace function mavi_conversas_aplicar_quarentena()
returns trigger
language plpgsql
as $$
begin
  -- O estado da fila nunca nasce de fora: toda linha entra como 'pendente',
  -- salvo quando o filtro do servidor marcou o veredito em `desfecho.filtro`.
  new.revisao := 'pendente';
  new.motivo_filtro := null;
  if new.desfecho ? 'filtro' then
    new.revisao := 'filtrada';
    new.motivo_filtro := left(new.desfecho -> 'filtro' ->> 'motivos', 300);
  end if;
  return new;
end;
$$;

drop trigger if exists mavi_conversas_quarentena on mavi_conversas;
create trigger mavi_conversas_quarentena
  before insert on mavi_conversas
  for each row execute function mavi_conversas_aplicar_quarentena();

-- VERIFICAÇÃO (roda depois, no SQL Editor):
-- -- tem que listar as 2 colunas novas:
-- select column_name, column_default from information_schema.columns
-- where table_name = 'mavi_conversas' and column_name in ('revisao', 'motivo_filtro');
-- -- tem que dar false (chave pública não grava o estado da fila):
-- select has_column_privilege('anon', 'mavi_conversas', 'revisao', 'insert');
