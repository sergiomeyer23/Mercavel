-- ============================================================================
-- Mercavel — colaboração (preço de gôndola): esquema do Supabase
-- ============================================================================
-- APLICADO no projeto Supabase "mercavel" em 2026-12-06 (SQL Editor, "Success").
-- Este arquivo é a cópia exata do que está rodando no projeto; se precisar mudar
-- o banco, muda aqui primeiro, roda no SQL Editor e commita junto.
-- COMO RODAR (de novo, se precisar): cola TODO o conteúdo no SQL Editor e clica
-- em Run. O script é idempotente (CREATE IF NOT EXISTS / DROP IF EXISTS /
-- CREATE OR REPLACE), então rodar duas vezes não quebra nada.
--
-- O QUE VERIFICAR DEPOIS (no dashboard, sem escrever nada)
--   - Table Editor: a tabela `envios` existe com as colunas `em_cascavel` e
--     `preco_referencia`, e SEM `captura_lat` / `captura_lng`.
--   - Storage: o bucket `etiquetas` existe e é privado (public = false).
--   - Authentication > Policies: aparecem as políticas de `envios` e de
--     `storage.objects`.
--   - Roda as consultas da seção VERIFICAÇÃO, no final deste arquivo.
--   - O teste de verdade é pelo app, quando o código estiver ligado: envia um
--     preço pelo celular e confere se a linha aparece no Table Editor com
--     status revisao_manual, e a foto no bucket `etiquetas`.
--
-- O QUE NUNCA FAZER
--   - NUNCA cola a chave `service_role` (a "secret key") em nenhum lugar:
--     nem no site, nem no repo, nem no chat. Ela dá acesso total ao banco.
--     O site usa só a chave `anon` (publishable), que é pública por desenho.
--   - Não desliga o RLS nem cria política de "todo mundo lê tudo" em `envios`:
--     foto e usuário de cada envio só aparecem para quem enviou; o público
--     só vê a view `precos_confirmados`.
--
-- O QUE MUDOU EM RELAÇÃO AO supabase/schema.sql ORIGINAL (o rascunho não testado)
--   - `captura_lat`/`captura_lng` saíram: agora só `em_cascavel` (boolean).
--   - Nova coluna `preco_referencia`: a mediana que o app calculou na base.
--   - Insert aceita status `em_analise` OU `revisao_manual` (antes só o primeiro).
--   - Bucket privado `etiquetas` + políticas de Storage (antes não existia).
--   - Triggers no Postgres fazem a triagem, o limite diário e os pontos (todo
--     envio espera revisão manual). Antes o comentário dizia que isso deveria
--     rodar "numa função do servidor com a chave de serviço" — não precisa:
--     não há service key nem Edge Function em nenhum lugar deste desenho.
--   - Grants explícitos para `anon`/`authenticated` (o SQL Editor não dá
--     acesso automático a tabelas novas).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- DECISÃO DE PRIVACIDADE: sem coordenada exata.
-- A tabela guarda só `em_cascavel` (boolean): true = foto tirada dentro da
-- caixa de Cascavel, false = fora, null = sem localização. É o app que calcula
-- isso na hora do envio, com a mesma caixa de `src/colaboracao/regras.ts`
-- (lat -25.15…-24.8, lng -53.65…-53.25). A coordenada exata nunca sai do celular.
-- Se um dia quiser guardar a coordenada, descomenta as duas linhas abaixo e o
-- app passa a enviar lat/lng junto com `em_cascavel`:
--   alter table envios add column captura_lat double precision;
--   alter table envios add column captura_lng double precision;
-- ----------------------------------------------------------------------------

-- ----------------------------------------------------------------------------
-- 1. Tabela `envios`
--    Campos alinhados com `src/colaboracao/tipos.ts` (Envio) e com o que
--    `src/colaboracao/nfce.ts` valida: da nota, só CNPJ + mês (AAAA-MM),
--    nunca CPF. `foto_path` é o caminho no bucket `etiquetas`, nunca a imagem.
-- ----------------------------------------------------------------------------
create table if not exists envios (
  id               uuid primary key default gen_random_uuid(),
  usuario_id       uuid not null references auth.users (id) on delete cascade,
  produto_id       text not null,
  mercado_id       text not null,
  preco            numeric(10, 2) not null check (preco > 0),
  preco_referencia numeric(10, 2),  -- mediana que o app calculou na base; null = produto sem preço na base
  criado_em        timestamptz not null default now(),
  foto_path        text not null,    -- ex.: <usuario_id>/<uuid>.jpg (dentro do bucket etiquetas)
  captura_em       timestamptz not null,
  em_cascavel      boolean,          -- true = dentro de Cascavel, false = fora, null = sem localização
  captura_origem   text not null check (captura_origem in ('camera_app', 'arquivo')),
  nota_cnpj        text,             -- só CNPJ (14 dígitos), nunca CPF
  nota_emissao     text,             -- mês da nota, formato AAAA-MM
  nota_valida      boolean,          -- dígito da chave + CNPJ conferidos no app
  status           text not null default 'em_analise'
                   check (status in ('em_analise', 'confirmado', 'revisao_manual', 'rejeitado')),
  motivos          text[] not null default '{}',
  pontos           integer not null default 0
);

-- Se o esquema antigo já tinha rodado, completa o que falta e tira as coordenadas.
alter table envios add column if not exists preco_referencia numeric(10, 2);
alter table envios add column if not exists em_cascavel boolean;
alter table envios drop column if exists captura_lat;
alter table envios drop column if exists captura_lng;

-- ----------------------------------------------------------------------------
-- 2. Índices (consultas dos triggers, da view e da tela "Meus envios")
-- ----------------------------------------------------------------------------
create index if not exists envios_produto_mercado on envios (produto_id, mercado_id, criado_em desc);
create index if not exists envios_usuario_dia on envios (usuario_id, criado_em desc);
create index if not exists envios_confirmacao on envios (produto_id, mercado_id, status, criado_em desc);
create index if not exists envios_mercado_status on envios (mercado_id, status, criado_em desc);

-- ----------------------------------------------------------------------------
-- 3. RLS: cada um só insere e lê os próprios envios.
--    O app só consegue inserir com status em_analise/revisao_manual e pontos = 0
--    (o que é "rejeitado" nem sai do navegador; o que é "confirmado" e os pontos
--    só o trigger decide). Não há política de update para o app: revisão manual
--    é feita pelo Gabriel no Table Editor do dashboard (papel postgres, que
--    passa por cima do RLS). Não existe papel de revisor na v1.
-- ----------------------------------------------------------------------------
alter table envios enable row level security;

drop policy if exists "insere o proprio envio" on envios;
create policy "insere o proprio envio" on envios for insert
  with check (usuario_id = auth.uid() and status in ('em_analise', 'revisao_manual') and pontos = 0);

drop policy if exists "le o proprio envio" on envios;
create policy "le o proprio envio" on envios for select
  using (usuario_id = auth.uid());

grant usage on schema public to anon, authenticated;
grant select, insert on envios to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. View pública: só os preços confirmados, sem foto, sem usuário, sem localização.
--    A view roda com os privilégios do dono (postgres) e por isso enxerga a tabela
--    mesmo com o RLS ligado — é o único caminho público de leitura. Não muda isso.
-- ----------------------------------------------------------------------------
create or replace view precos_confirmados as
  select produto_id, mercado_id, preco, criado_em
  from envios
  where status = 'confirmado';

-- a view é "atualizável" e roda como dona: sem o revoke, um grant padrão deixaria apagar preços por ela
revoke all on precos_confirmados from anon, authenticated;
grant select on precos_confirmados to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. Bucket privado `etiquetas` + políticas de Storage.
--    A foto vai para `etiquetas/<id-do-usuario>/<uuid>.jpg` e só o próprio
--    usuário consegue enviar, ler e apagar o que está na sua pasta.
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('etiquetas', 'etiquetas', false, 2097152, array['image/jpeg'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "envia a propria foto" on storage.objects;
create policy "envia a propria foto" on storage.objects for insert
  with check (bucket_id = 'etiquetas' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "le a propria foto" on storage.objects;
create policy "le a propria foto" on storage.objects for select
  using (bucket_id = 'etiquetas' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "apaga a propria foto" on storage.objects;
create policy "apaga a propria foto" on storage.objects for delete
  using (bucket_id = 'etiquetas' and (storage.foldername(name))[1] = auth.uid()::text);

-- ----------------------------------------------------------------------------
-- 6. Funções dos triggers.
--    SECURITY DEFINER: o trigger precisa ler e atualizar a tabela por dentro,
--    e o usuário do app não tem política de update — a função roda com os
--    privilégios de quem a criou (postgres), sem expor nada ao app.
-- ----------------------------------------------------------------------------

-- anexa um motivo sem repetir (a triagem do servidor e a do app usam os
-- mesmos textos de `src/colaboracao/regras.ts`).
create or replace function anexar_motivo(motivos text[], motivo text)
returns text[]
language sql
immutable
as $$
  select case
    when coalesce(motivos, '{}') @> array[motivo] then coalesce(motivos, '{}')
    else array_append(coalesce(motivos, '{}'), motivo)
  end;
$$;

-- Validação + triagem no servidor, antes de gravar (espelha `avaliarEnvio`).
-- Rejeita (o insert falha e o app mostra o erro): preço inválido ou acima de
-- R$ 10.000, envio sem foto, produto/mercado com id inválido e mais de 30
-- envios no mesmo dia. O resto vira motivo de revisão manual.
create or replace function validar_envio()
returns trigger
language plpgsql
security definer
as $$
declare
  envios_hoje integer;
begin
  NEW.motivos := coalesce(NEW.motivos, '{}');
  -- a data é do servidor: o app não escolhe (senão fura o limite diário e a janela de 7 dias)
  NEW.criado_em := now();

  if NEW.preco is null or NEW.preco <= 0 or NEW.preco > 10000 then
    raise exception 'preço inválido';
  end if;
  if NEW.foto_path is null or NEW.foto_path = '' then
    raise exception 'sem foto da etiqueta';
  end if;
  -- a foto tem que estar na pasta do próprio usuário e já ter subido pro bucket
  -- (o app envia a foto antes do insert); sem isso o foto_path é só texto do cliente.
  if NEW.foto_path not like NEW.usuario_id::text || '/%'
     or not exists (select 1 from storage.objects o
                    where o.bucket_id = 'etiquetas' and o.name = NEW.foto_path) then
    raise exception 'foto da etiqueta não encontrada';
  end if;
  if NEW.produto_id !~* '^[a-z0-9][a-z0-9-]{0,99}$'
     or NEW.mercado_id !~* '^[a-z0-9][a-z0-9-]{0,99}$' then
    raise exception 'produto ou mercado inválido';
  end if;

  -- limite diário: 30 envios por dia (dia UTC; o app conta no fuso do usuário —
  -- a guarda do servidor é contra abuso, não uma cota exata).
  select count(*) into envios_hoje
  from envios
  where usuario_id = NEW.usuario_id
    and criado_em >= date_trunc('day', now());
  if envios_hoje >= 30 then
    raise exception 'limite de 30 envios por dia';
  end if;

  -- foto de arquivo, não tirada no app (a foto com mais de 15 minutos só vale
  -- quando foi tirada no app — igual ao `avaliarEnvio`).
  if NEW.captura_origem = 'arquivo' then
    NEW.motivos := anexar_motivo(NEW.motivos, 'foto enviada de arquivo, não tirada no app');
  elsif abs(extract(epoch from (now() - NEW.captura_em))) > 15 * 60 then
    NEW.motivos := anexar_motivo(NEW.motivos, 'foto tirada há mais de 15 minutos');
  end if;

  -- localização: null = sem localização, false = fora de Cascavel
  if NEW.em_cascavel is null then
    NEW.motivos := anexar_motivo(NEW.motivos, 'sem localização');
  elsif not NEW.em_cascavel then
    NEW.motivos := anexar_motivo(NEW.motivos, 'localização fora de Cascavel');
  end if;

  -- preço fora de 0.4x–2.5x da mediana que o app calculou (a base de produtos
  -- vive no repo, não no Supabase — por isso o app envia a mediana junto).
  if NEW.preco_referencia is not null and NEW.preco_referencia > 0
     and (NEW.preco / NEW.preco_referencia < 0.4
          or NEW.preco / NEW.preco_referencia > 2.5) then
    NEW.motivos := anexar_motivo(NEW.motivos, 'preço muito diferente do que a base tem pra esse produto');
  end if;

  -- nota enviada com chave inválida (CNPJ fora do formato também conta)
  if NEW.nota_cnpj is not null
     and (NEW.nota_cnpj !~ '^\d{14}$' or NEW.nota_valida is distinct from true) then
    NEW.motivos := anexar_motivo(NEW.motivos, 'chave da nota fiscal inválida');
  end if;

  -- nada vale sozinho: todo envio espera o revisor, diga o app o que disser
  NEW.status := 'revisao_manual';

  return NEW;
end;
$$;

-- Pontos na aprovação (o revisor muda o status para confirmado no Table Editor).
-- Calculados sobre o que já estava confirmado antes: 1 de base, +2 se o produto
-- estava sem confirmação há mais de 14 dias, +3 se é a primeira confirmação
-- daquele mercado, +1 com nota fiscal válida.
create or replace function pontuar_envio()
returns trigger
language plpgsql
security definer
as $$
declare
  tem_confirmado_recente boolean;
  tem_confirmado_mercado boolean;
  pontos_novos integer;
begin
  select exists (
    select 1 from envios
    where produto_id = NEW.produto_id
      and mercado_id = NEW.mercado_id
      and status = 'confirmado'
      and id <> NEW.id
      and criado_em >= now() - interval '14 days'
  ) into tem_confirmado_recente;

  select exists (
    select 1 from envios
    where mercado_id = NEW.mercado_id
      and status = 'confirmado'
      and id <> NEW.id
  ) into tem_confirmado_mercado;

  pontos_novos := 1
    + (case when not tem_confirmado_recente then 2 else 0 end)
    + (case when not tem_confirmado_mercado then 3 else 0 end)
    + (case when coalesce(NEW.nota_valida, false) then 1 else 0 end);
  NEW.pontos := pontos_novos;
  NEW.motivos := '{}';
  return NEW;
end;
$$;

-- ----------------------------------------------------------------------------
-- 7. Triggers
-- ----------------------------------------------------------------------------
drop trigger if exists validar_envio_trigger on envios;
create trigger validar_envio_trigger before insert on envios
  for each row execute function validar_envio();

-- a confirmação automática por 2ª pessoa saiu: duas contas anônimas bastavam para publicar preço falso
drop trigger if exists confirmar_envios_insert on envios;
drop trigger if exists confirmar_envios_update on envios;
drop function if exists confirmar_envios();

drop trigger if exists pontuar_envio_trigger on envios;
create trigger pontuar_envio_trigger before update of status on envios
  for each row when (NEW.status = 'confirmado' and OLD.status is distinct from 'confirmado')
  execute function pontuar_envio();

-- ----------------------------------------------------------------------------
-- VERIFICAÇÃO (roda no SQL Editor DEPOIS do script, para conferir que deu certo)
-- ----------------------------------------------------------------------------
-- -- triggers criados (schema.sql cria 2; aviso-email.sql cria mais 1):
-- select trigger_name from information_schema.triggers
--  where event_object_table = 'envios';
--
-- -- políticas da tabela (tem que listar as 2):
-- select policyname, cmd from pg_policies where tablename = 'envios';
--
-- -- políticas do Storage (tem que listar as 3):
-- select policyname, cmd from pg_policies
--  where schemaname = 'storage' and tablename = 'objects';
--
-- -- bucket privado (tem que existir, com public = false):
-- select id, public from storage.buckets where id = 'etiquetas';
--
-- -- colunas novas existem e as de coordenada não (tem que listar as 2, e nada de lat/lng):
-- select column_name from information_schema.columns
--  where table_name = 'envios' and column_name in ('em_cascavel', 'preco_referencia', 'captura_lat', 'captura_lng');
--
-- -- INSERT DE TESTE (opcional, depois que o app já fez login anônimo uma vez):
-- -- pega um id de usuário em Authentication > Users e substitui abaixo.
-- -- o insert fica revisao_manual com 0 ponto; o update aprova e dá os pontos.
-- -- depois apaga a linha de teste para não sujar a view de confirmados.
-- insert into envios (usuario_id, produto_id, mercado_id, preco, preco_referencia, foto_path, captura_em, em_cascavel, captura_origem)
-- values ('<UUID-DO-USUARIO>', 'teste-produto', 'muffato', 10.00, 10.00, '<UUID-DO-USUARIO>/teste.jpg', now(), true, 'camera_app');
-- update envios set status = 'confirmado' where produto_id = 'teste-produto';
-- select id, status, pontos from envios where produto_id = 'teste-produto';
-- delete from envios where produto_id = 'teste-produto';
