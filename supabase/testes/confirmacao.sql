insert into auth.users(id) values ('11111111-1111-1111-1111-111111111111'),('22222222-2222-2222-2222-222222222222');
insert into storage.objects(bucket_id,name) values ('etiquetas','11111111-1111-1111-1111-111111111111/a.jpg'),('etiquetas','22222222-2222-2222-2222-222222222222/b.jpg');
\echo === A) foto que nao existe (esperado: ERRO foto da etiqueta nao encontrada)
insert into envios (usuario_id, produto_id, mercado_id, preco, foto_path, captura_em, em_cascavel, captura_origem)
values ('11111111-1111-1111-1111-111111111111','p','muffato',10,'FOTO-QUE-NAO-EXISTE.jpg',now(),true,'camera_app');
\echo === B) foto de OUTRO usuario (esperado: ERRO)
insert into envios (usuario_id, produto_id, mercado_id, preco, foto_path, captura_em, em_cascavel, captura_origem)
values ('11111111-1111-1111-1111-111111111111','p','muffato',10,'22222222-2222-2222-2222-222222222222/b.jpg',now(),true,'camera_app');
\echo === C) dois usuarios, preco parecido (esperado: os dois revisao_manual, 0 ponto, 0 na view)
insert into envios (usuario_id, produto_id, mercado_id, preco, preco_referencia, foto_path, captura_em, em_cascavel, captura_origem)
values ('11111111-1111-1111-1111-111111111111','teste-produto','muffato',10.00,10.00,'11111111-1111-1111-1111-111111111111/a.jpg',now(),true,'camera_app');
insert into envios (usuario_id, produto_id, mercado_id, preco, preco_referencia, foto_path, captura_em, em_cascavel, captura_origem)
values ('22222222-2222-2222-2222-222222222222','teste-produto','muffato',10.20,10.00,'22222222-2222-2222-2222-222222222222/b.jpg',now(),true,'camera_app');
select left(usuario_id::text,2) usuario, status, pontos from envios where produto_id='teste-produto' order by usuario_id;
select count(*) as na_view from precos_confirmados;
\echo === D) revisor aprova o primeiro (esperado: confirmado, 6 pontos, 1 na view)
update envios set status='confirmado' where usuario_id='11111111-1111-1111-1111-111111111111';
select left(usuario_id::text,2) usuario, status, pontos from envios where produto_id='teste-produto' order by usuario_id;
select count(*) as na_view from precos_confirmados;
select id, file_size_limit, allowed_mime_types from storage.buckets;
\echo === E) um aviso por envio gravado (esperado: 2)
select count(*) as avisos, count(distinct url) as destinos from net.chamadas;
\echo === F) aviso quebrado nao derruba o envio (esperado: WARNING e 3 envios)
drop table net.chamadas;
insert into envios (usuario_id, produto_id, mercado_id, preco, foto_path, captura_em, em_cascavel, captura_origem)
values ('11111111-1111-1111-1111-111111111111','outro','muffato',5,'11111111-1111-1111-1111-111111111111/a.jpg',now(),true,'camera_app');
select count(*) as envios from envios;
