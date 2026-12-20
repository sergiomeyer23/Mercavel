insert into auth.users(id) values ('11111111-1111-1111-1111-111111111111'),('22222222-2222-2222-2222-222222222222');
insert into storage.objects(bucket_id,name) values ('etiquetas','11111111-1111-1111-1111-111111111111/a.jpg'),('etiquetas','22222222-2222-2222-2222-222222222222/b.jpg');
\echo === A) foto que nao existe (esperado: ERRO foto da etiqueta nao encontrada)
insert into envios (usuario_id, produto_id, mercado_id, preco, foto_path, captura_em, em_cascavel, captura_origem)
values ('11111111-1111-1111-1111-111111111111','p','muffato',10,'FOTO-QUE-NAO-EXISTE.jpg',now(),true,'camera_app');
\echo === B) foto de OUTRO usuario (esperado: ERRO)
insert into envios (usuario_id, produto_id, mercado_id, preco, foto_path, captura_em, em_cascavel, captura_origem)
values ('11111111-1111-1111-1111-111111111111','p','muffato',10,'22222222-2222-2222-2222-222222222222/b.jpg',now(),true,'camera_app');
\echo === C) fluxo legitimo, 2 usuarios (esperado: os dois confirmado, 6 pontos)
insert into envios (usuario_id, produto_id, mercado_id, preco, preco_referencia, foto_path, captura_em, em_cascavel, captura_origem)
values ('11111111-1111-1111-1111-111111111111','teste-produto','muffato',10.00,10.00,'11111111-1111-1111-1111-111111111111/a.jpg',now(),true,'camera_app');
insert into envios (usuario_id, produto_id, mercado_id, preco, preco_referencia, foto_path, captura_em, em_cascavel, captura_origem)
values ('22222222-2222-2222-2222-222222222222','teste-produto','muffato',10.20,10.00,'22222222-2222-2222-2222-222222222222/b.jpg',now(),true,'camera_app');
select left(usuario_id::text,2) usuario, status, pontos from envios where produto_id='teste-produto' order by usuario_id;
select id, file_size_limit, allowed_mime_types from storage.buckets;
