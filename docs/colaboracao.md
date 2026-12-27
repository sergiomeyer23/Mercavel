# Preço de gôndola enviado pelas pessoas

o que dá pra coletar dos sites dos mercados é preço de e-commerce. o preço da loja física só vem de quem
está lá, por isso existe a tela `/contribuir`: a pessoa fotografa a etiqueta e manda o preço.

isso está ao vivo. os envios vão para o projeto Supabase "mercavel" (tabela `envios`, bucket privado
`etiquetas`). o preço só vira confirmado quando o revisor (o Gabriel, no Table Editor) aprova; a
confirmação automática por 2 pessoas saiu. quando as variáveis do Supabase não estão configuradas
(dev sem `.env.local`), a tela cai para o modo demonstração local (`localStorage`) — a página nunca
quebra por falta de backend.

## como ligar (deploy)

1. no dashboard do Supabase (projeto "mercavel"), em Authentication → Sign In / Providers, confirma que
   o login anônimo está ativado.
2. no Vercel, em Settings → Environment Variables, coloca as duas variáveis e faz redeploy:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
3. o esquema do banco está em `supabase/schema.sql` — é a cópia exata do que foi aplicado no projeto em
   2026-12-06. se mudar o banco, muda o arquivo primeiro, roda no SQL Editor e commita junto.
4. nunca coloca a secret key (`service_role`) no site, no repo ou no chat: ela dá acesso total ao banco e
   nada no código precisa dela. o site usa só a chave publishable, que é pública por desenho.

## como um envio é tratado

1. a pessoa escolhe o produto (pelo nome ou pelo código de barras, que só serve pra achar o produto),
   o mercado, o preço e tira a foto da etiqueta. a tela mostra a mediana do produto na base (e o preço
   dele no mercado escolhido, quando existe) pra proteger contra erro de digitação.
2. a foto sai da câmera do próprio app, que grava hora e localização no momento do clique. foto de galeria
   é aceita, mas vai pra revisão manual. os metadados EXIF não servem de prova, porque dá pra apagar e
   editar.
3. a triagem automática roda duas vezes: no app (`src/colaboracao/regras.ts`) e no servidor (trigger
   `validar_envio` em `supabase/schema.sql`):
   - rejeita preço inválido, envio sem foto e mais de 30 envios no mesmo dia (o que é rejeitado nem sai
     do navegador)
   - anota como motivo de atenção foto de arquivo, foto com mais de 15 minutos, envio sem localização ou
     fora de Cascavel, preço fora de 0,4x a 2,5x do preço mediano que a base já tem e chave de nota fiscal
     inválida
   - todo o resto entra como "revisão manual", com ou sem motivo
4. o preço só vira "confirmado" quando o revisor aprova. a confirmação automática por 2 pessoas saiu
   porque bastavam duas sessões anônimas para publicar um preço falso.
5. os pontos só contam quando o envio é confirmado: 1 de base, 2 a mais se o produto estava sem confirmação
   há mais de 14 dias, 3 a mais se for o primeiro envio confirmado daquele mercado e 1 a mais com nota
   fiscal válida. não há troca por dinheiro nem Pix. antes disso é preciso resolver custo, fraude e as
   questões legais e fiscais, que eu não sei responder.
6. os preços confirmados aparecem na página do produto (view pública `precos_confirmados`, sem foto, sem
   usuário, sem localização). os envios de cada pessoa aparecem só pra ela, em "Meus envios", com a foto
   por URL assinada (válida por 1 hora).

## revisão manual

não existe papel de revisor no app: quem revisa é o Gabriel, direto no Table Editor do Supabase, mudando
o status do envio para `confirmado` (o trigger `pontuar_envio` calcula os pontos) ou `rejeitado`. cada
envio novo manda um e-mail de aviso ao revisor (`supabase/aviso-email.sql` + `aviso-email.gs`, até 50 por dia). o "modo
revisor" que existia na tela Meus envios foi apagado — estava aberto pra qualquer visitante.

## nota fiscal (opcional)

a chave de acesso da NFC-e tem 44 dígitos (`nfce.ts`). dela dá pra ler o estado, o mês, o CNPJ do mercado
e o dígito verificador, sem consultar a SEFAZ. o app confere o dígito da chave e o do CNPJ e guarda só o
CNPJ e o mês. CPF, itens da compra e o link do QR code não são guardados.

isso mostra que a chave está bem formada, não que a nota existe. confirmar na SEFAZ exigiria um acesso
que o projeto não tem.

## LGPD

não é parecer jurídico. a foto e a localização do envio são dado pessoal, e por isso a tela pede
consentimento antes de enviar. a coordenada exata nunca sai do celular: o app calcula só se a foto foi
tirada dentro da caixa de Cascavel (lat -25.15…-24.8, lng -53.65…-53.25) e envia o booleano
`em_cascavel` — a tabela nem tem coluna para a coordenada. CPF nunca é pedido. antes de lançar de verdade,
principalmente se houver recompensa em dinheiro, vale falar com alguém de jurídico.

## o que falta

- ler o número da foto da etiqueta (OCR) e conferir com o preço digitado. isso não foi feito.
- um painel de revisão dentro do app (hoje é no Table Editor do Supabase).
