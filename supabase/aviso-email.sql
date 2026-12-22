-- Aviso por e-mail de cada envio para revisar. Roda no SQL Editor DEPOIS do schema.sql (é idempotente).
-- O banco chama um Google Apps Script (supabase/aviso-email.gs), que manda o e-mail para o dono do script.
-- O endereço do script é segredo e fica no Vault do Supabase, nunca neste arquivo. Uma vez só:
--   select vault.create_secret('<URL do app da Web>', 'aviso_revisao_url');
create extension if not exists pg_net;

create or replace function avisar_revisao()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  destino text;
begin
  select decrypted_secret into destino from vault.decrypted_secrets where name = 'aviso_revisao_url';
  if destino is not null then
    perform net.http_post(
      url := destino,
      body := jsonb_build_object('produto', NEW.produto_id, 'mercado', NEW.mercado_id, 'preco', NEW.preco,
                                 'motivos', NEW.motivos, 'foto', NEW.foto_path),
      timeout_milliseconds := 15000
    );
  end if;
  return NEW;
exception when others then
  -- o aviso nunca pode derrubar o envio
  raise warning 'aviso de revisão não saiu: %', sqlerrm;
  return NEW;
end;
$$;

drop trigger if exists avisar_revisao_trigger on envios;
create trigger avisar_revisao_trigger after insert on envios
  for each row execute function avisar_revisao();
