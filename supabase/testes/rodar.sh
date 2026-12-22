#!/usr/bin/env bash
# Roda o schema.sql num Postgres 14 descartável (docker) com stubs do Supabase e executa o cenário de envio e revisão.
# Uso: bash supabase/testes/rodar.sh   (não toca no Supabase de verdade)
set -euo pipefail
AQUI="$(cd "$(dirname "$0")" && pwd)"
docker rm -f mercavel-pgteste >/dev/null 2>&1 || true
docker run -d --name mercavel-pgteste -e POSTGRES_PASSWORD=x postgres:14 >/dev/null
trap 'docker rm -f mercavel-pgteste >/dev/null' EXIT
for _ in $(seq 1 20); do sleep 2; docker exec mercavel-pgteste psql -U postgres -c 'select 1' >/dev/null 2>&1 && break; done
docker cp "$AQUI/stubs-supabase.sql" mercavel-pgteste:/stubs.sql
docker cp "$AQUI/../schema.sql" mercavel-pgteste:/schema.sql
docker cp "$AQUI/confirmacao.sql" mercavel-pgteste:/confirmacao.sql
docker exec mercavel-pgteste psql -U postgres -v ON_ERROR_STOP=1 -q -f /stubs.sql
docker exec mercavel-pgteste psql -U postgres -v ON_ERROR_STOP=1 -q -f /schema.sql 2>&1 | grep -v NOTICE || true
# o pg_net não existe no Postgres comum: o stub faz o papel dele
grep -v '^create extension' "$AQUI/../aviso-email.sql" | docker exec -i mercavel-pgteste psql -U postgres -v ON_ERROR_STOP=1 -q 2>&1 | grep -v NOTICE || true
docker exec mercavel-pgteste psql -U postgres -c "insert into vault.decrypted_secrets values ('aviso_revisao_url','https://exemplo.invalid/aviso')" >/dev/null
docker exec mercavel-pgteste psql -U postgres -f /confirmacao.sql 2>&1 | grep -v '^INSERT'
