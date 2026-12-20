# Preço de clube

Preço que só vale para quem é cadastrado no clube de vantagens do mercado. Só entra o que o mercado publica
sem login. Sem fonte pública, sem preço de clube.

## Fontes (conferidas em 20/12/2026)

| Mercado | Clube | Onde o preço aparece | Exige login | Situação |
|---|---|---|---|---|
| Irani | Clubi | irani.delivery, campo `clubSale` do produto | não | coletado |
| Riviera | Clube Riviera | rmaisdelivery.com.br, campo `showcaseSale` com `salesChannel: PHYGITAL` | não | coletado |
| Muffato | ClubeFato | clubefato.supermuffato.com.br, área do cliente | sim | pendente |
| Festval | Sou Festval | aplicativo; a página pública lista os produtos, sem um segundo preço | sim | pendente |
| Atacadão | Meu Atacadão | cupons ativados no aplicativo | sim | pendente |

Os pendentes só entram se o mercado passar a publicar o preço sem login. Não usar conta pessoal na coleta.

## Regras da coleta

- Os dois preços vêm na mesma página que a coleta já lia: nenhuma requisição a mais.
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
