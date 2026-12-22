# Preço de clube

Preço que só vale para quem é cadastrado no clube de vantagens do mercado. Só entra o que o mercado publica
sem login. Sem fonte pública, sem preço de clube.

## Fontes (conferidas em 22/12/2026)

| Mercado | Clube | Onde o preço aparece | Exige login | Situação |
|---|---|---|---|---|
| Irani | Clubi | irani.delivery, campo `clubSale` do produto | não | coletado; a loja não publica nenhuma oferta desde 21/12 |
| Riviera | Clube Riviera | rmaisdelivery.com.br, campo `showcaseSale` com `salesChannel: PHYGITAL` | não | coletado |
| Muffato | ClubeFato | encarte oficial em supermuffato.com.br/lojas-fisicas ("Cliente ClubeFato paga apenas") | não | lido do encarte |
| Festval | Sou Festval | aplicativo; a página pública lista os produtos, sem um segundo preço | sim | pendente |
| Atacadão | Meu Atacadão | folheto oficial da loja Cascavel em atacadao.com.br ("oferta ativada no app") | não | lido do encarte |

A área do cliente do ClubeFato e os cupons do aplicativo do Atacadão exigem login e ficam de fora: dos dois
mercados só entra o que está no encarte público. Os pendentes só entram se o mercado passar a publicar o preço
sem login. Não usar conta pessoal na coleta.

## Encartes (Muffato e Atacadão)

O encarte é imagem, então **a leitura é manual** e fica em `dados/encartes-clube.json`, com link, validade, página,
os dois preços impressos e os códigos de barras. O `montar` aplica a cada coleta o que estiver vigente
(`scripts/lib/encartes.mjs`), sem nenhuma requisição a mais.

- O preço normal do site continua sendo o coletado na loja online; o de clube é o da loja física.
- Só entra preço de uma unidade com o clube. Ficam de fora: "leve X pague Y", desconto na segunda unidade, preço
  que também exige o cartão do mercado e preço por quantidade para comerciante.
- O item só vale para o código de barras conferido. "Vários sabores" inclui os sabores do mesmo tamanho e linha.
- Se o preço normal coletado estiver mais de 25% longe do impresso, o item não é usado.
- Dois encartes com o mesmo produto: vale o que vem antes no arquivo (o regional vem antes do estadual).
- Clube sem oferta no dia continua em `/clubes`, com o motivo (`clubesSemOferta` em `src/clubes.ts`).
- Encarte vencido some sozinho do site e o `montar` avisa no GitHub Actions que falta ler o novo.

Para ler um encarte novo: abrir a página da loja sem login, conferir se Cascavel está na lista de cidades, anotar
os itens no arquivo e rodar `npm test` e `npm run montar`.

## Regras da coleta

- Irani e Riviera: os dois preços vêm na mesma página que a coleta já lia, nenhuma requisição a mais.
- Nas lojas Mercafacil vale a regra do próprio site para mostrar o selo "Clube" (`lerClube` em
  `scripts/lib/mercafacil.mjs`). Vitrine `ECOMMERCE` é oferta online aberta, não é clube.
- Ficam de fora: oferta personalizada, "leve X pague Y" (não tem preço unitário) e oferta que ainda não começou.
- Preço de clube igual ou maior que o normal não é gravado.
- Oferta em formato desconhecido: o produto segue com o preço normal e a coleta registra um aviso.

## Campos

| Catálogo coletado | `prices.json` | No site (`Price.club`) |
|---|---|---|
| `precoClube` | `vc` | `price` |
| `clube` | `cl` | `name` |
| `condicaoClube` | `cc` | `condition` |
| `clubeAte` (último dia, horário de Brasília) | `cf` | `until` |

Todos são opcionais. Oferta vencida some do site sozinha, mesmo antes da próxima coleta.

## Acompanhar

O log da coleta mostra quantos produtos vieram com preço de clube por mercado, e o `montar` mostra quantos
entraram na base. Zero no Irani ou no Riviera gera um aviso no GitHub Actions: a fonte parou de publicar ou mudou.
No Muffato e no Atacadão o aviso sai quando não há encarte vigente.
