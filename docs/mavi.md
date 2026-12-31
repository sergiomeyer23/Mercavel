# Mavi — assistente de compras do Mercavel

A Mavi monta a lista por conversa e compara o total da cesta por mercado.
Preço sempre aparece com mercado, fonte e data de coleta.

## Estado atual: Fases 0, 1 e 2 determinísticas

Implementado:

- contratos TypeScript e schemas Zod em `src/mavi/contratos.ts`;
- adapter da base JSON versionada com índices em memória em `src/mavi/base.ts`
  e `src/mavi/base-servidor.ts`;
- fixtures congeladas para testes em `src/mavi/fixtures.ts`;
- parser de regras em português em `src/mavi/parser-regras.ts`;
- matching determinístico com sinônimos, erro de digitação, marca, tamanho,
  restrições e ambiguidade essencial em `src/mavi/matching.ts`;
- ferramentas internas de busca, item, total, divisão em até dois mercados,
  maiores diferenças e FAQ em `src/mavi/ferramentas.ts`;
- orquestrador e templates em `src/mavi/conversa.ts`;
- endpoint `POST /api/mavi/conversa` e status `GET /api/mavi/conversa`;
- interface da Fase 2: entrada da Mavi na home, página `/mavi`, painel de
  conversa mobile-first, lista de compras visível e editável fora do chat
  **sem preço**, expressões oficiais reagindo ao estado, persistência local
  do estado estruturado, vínculo com a lista de compras do cliente no
  Mercavel ("Lista da Mavi" na gôndola) e espelho dos itens resolvidos na
  cesta de comparação sem apagar itens montados na mão. A comparação de
  preços só aparece quando a pessoa toca em **Comparar preços** (ou pede na
  conversa): aí a Mavi busca os produtos da lista nos mercados e mostra o
  menor preço de cada item e o total por mercado.

Ainda não implementado:

- parser LLM, quota, Redis e fallback de provedor (Fase 3);
- página “Por dentro do Mercavel” e eval ao vivo (Fase 4).

## Regras que não mudam

- LLM nunca inventa produto, preço, mercado, data ou disponibilidade.
- Nesta fase não há LLM: regras interpretam, código decide, dado responde.
- Texto final é template com números vindos dos cards.
- Ranking principal só com cesta completa; parcial fica separado com faltantes.
- Total mostra a data de coleta mais antiga entre os itens usados.
- Divisão em dois mercados só é recomendada com economia de pelo menos 10%
  e R$ 20 contra o melhor mercado único completo.
- Preço de clube não entra no total padrão.
- Item por kg fica fora do total de pacotes nesta fase, rotulado no card.
- Sem conta: o cliente guarda o estado estruturado e o servidor recalcula tudo.
- Conversa comum (“oi”, “fala comigo”, “obrigado”, “quem é você?”, nome,
  sentimento, fome, “quero economizar”, “tá caro”, piada, “o que tem na
  minha lista?”, “limpa a lista”) responde como conversa e não vira item da
  lista; saudação na frente de uma lista continua sendo lista. Item ambíguo
  ou não encontrado impede total completo.

## Endpoint

`POST /api/mavi/conversa`

Exemplo mínimo:

```json
{
  "versao": 1,
  "idMensagem": "msg-1",
  "sessaoId": "sessao-local",
  "acao": "mensagem",
  "mensagem": "arroz 5kg, feijão carioca 1kg, 2 leites, café 500g",
  "estado": {
    "versao": 1,
    "revisao": 0,
    "versaoBase": null,
    "linhas": [],
    "preferencias": { "mercadosClube": [] },
    "atualizadoEm": "2026-12-29T12:00:00.000Z"
  }
}
```

A resposta traz `estado` canônico, `texto` por template, `cards`, `modo`,
`expressao` da Mavi, `versaoBase` e `avisos` em códigos fechados.

Ações aceitas: `mensagem`, `recalcular`, `escolher_opcao` e `editar_lista`.
`sessaoId` é opcional.

Cada mensagem é registrada no Supabase para treino futuro: ver
[`src/mavi/REGISTRO-CONVERSAS.md`](../src/mavi/REGISTRO-CONVERSAS.md).

## Kill switch

Para desligar a conversa sem apagar a lista do cliente, gere um novo deploy com:

```text
MAVI_ATIVA=0
```

Com a Mavi desligada, o endpoint responde em modo manual e mantém o estado
revalidado. Busca e lista atuais do site não dependem deste endpoint.
