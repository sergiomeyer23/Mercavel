# Brief — Mavi conversacional (Fase 3)

Leia antes: `docs/mavi-conversacional.md` (arquitetura e auditoria) e
`AGENTS.md` (regras da casa: arquivo <300 linhas, teto 500; função faz uma
coisa; tipo explícito em assinatura pública; nunca enfraqueça teste).

## Contexto

A Mavi hoje é um pipeline determinístico de **uma ação por mensagem**
(`src/mavi/conversa.ts` + `parser-regras.ts`), sem estado de conversa.
A missão: arquitetura modular com plano de ações (multi-intenção), contexto
de sessão com desfazer, camada LLM trocável (Groq) com **fallback total**
para o motor atual, ferramentas novas (busca, categorias, mercados, ocasião,
orçamento) — **sem regressão**: a suíte atual (831 unitários), a bateria
cega (131/132) e os e2e (62/62) são o piso.

Existe uma suíte nova, `src/mavi/evals-conversacionais.test.ts` (+ `casos.ts`),
com 107 casos. Baseline de hoje: **60 passam, 32 falham, 15 pulados**
(`requerLLM`). Seu trabalho é fazer as 32 falhas passarem sem quebrar as 60
nem o resto da suíte. **Não edite os casos nem o executor da suíte** — se um
caso parecer errado, pare e reporte, não ajuste a prova.

A chave da Groq **não existe** nesta fase: `GROQ_API_KEY` estará ausente.
Toda a camada LLM deve ser construída e testada com provedor fake injetado;
em produção sem a chave, o caminho é 100% determinístico.

## Entregas, nesta ordem

### 1. Contratos (`contratos.ts`)

- Extraia `linhaMaviSchema` do `estadoMaviSchema` e reutilize.
- Novo `ContextoMavi` (interface + schema zod, campo **opcional**
  `contexto` em `EstadoMavi`/`estadoMaviSchema`):

```ts
interface ContextoMavi {
  ultimaLinhaId: string | null
  ultimoTermoMencionado: string | null
  orcamentoCentavos: number | null
  ocasiaoPendente: { ocasiao: string; pessoas: number | null } | null
  propostaPendente: { rotulos: string[]; itens: ItemParser[] } | null
  desfazer: { rotulo: string; linhas: LinhaMavi[] }[] // máx. 10
}
```

- `estadoVazio()` não muda (contexto ausente = padrão). Nada pessoal no
  contexto: nome de pessoa nunca é gravado.

### 2. Plano de ações (`plano-acoes.ts`, novo)

Union `AcaoPlano` e `planoAcoesSchema` (zod) exatamente como em
`docs/mavi-conversacional.md`: adicionar, remover, trocar,
mudar_quantidade, buscar, comparar, total (com `mercadoNome` opcional),
categorias, mercados, faq, papo, ocasiao, orcamento, desfazer, esclarecer.
`ReferenciaItem`: `{tipo:'termo', termo}` | `{tipo:'ultimo'}` |
`{tipo:'mencionado'}`.

### 3. Contexto (`contexto.ts`, novo)

- `contextoDoEstado(estado)`: devolve o contexto ou o padrão.
- `comContexto(estado, contexto)`: devolve estado atualizado.
- `resolverReferencia(estado, ref)`: linha alvo, ou `{ambigua: true}`, ou
  null. `ultimo` = `ultimaLinhaId` se ainda existe, senão a última linha.
- `atualizarContextoAposMutacao(antes, depois, rotulo)`: se `linhas`
  mudaram, empilha `{rotulo, linhas: antes.linhas}` (máx. 10) e atualiza
  `ultimaLinhaId` para a última linha de `depois`. Sem mudança, não empilha.
- `aplicarDesfazer(estado)`: desempilha e restaura as linhas, ou null.

### 4. Ferramentas novas (`ferramentas.ts` ou módulo novo `ferramentas-busca.ts`)

- `buscarProdutos(base, termo, agora)`: resolve o termo com `resolverItem`
  (sem tocar na lista). Devolve `{ encontrou, rotulo, menorOferta,
  opcoes }`. É a base honesta do "vocês têm X?": sem candidato = não tem.
- `listarCategorias(base)`: categorias canônicas presentes, com contagem de
  produtos da base por categoria (use `categoryId`/dataset canônico como
  fonte disponível; o texto lista nomes legíveis: Hortifruti, Açougue,
  Mercearia, Padaria, Frios, Congelados, Bebidas, Limpeza, Higiene, Pet,
  Utilidades, Peixaria — só as que tiverem produto ou forem canônicas).
- `listarMercados(base)`: mercados com nome e data da última coleta.
- Em `ocasioes.ts` (novo): modelos de ocasião `churrasco`,
  `cafe_da_manha`, `festa`, `semana`, cada um com itens (termos canônicos)
  e quantidade por pessoa, em duas variantes (`economica`, `caprichada`).
  `sugerirParaOcasiao(base, ocasiao, pessoas, estilo)` devolve a proposta:
  itens resolvidos via `adicionarItens` num estado **descartável** (para
  saber o que tem preço e o que é sem_preco), rótulos e total estimado dos
  itens com preço. Proposta nunca altera a lista real.
- `montarComOrcamento(base, estado, itens, tetoCentavos)`: resolve os itens
  na ordem pedida, soma pelo menor preço de cada um e inclui enquanto couber
  no teto; devolve `{ estado, incluidos, fora: {rotulo, motivo}[], 
  totalCentavos }`. Item sem preço conta como fora com motivo "sem preço na
  base". Nunca estoura o teto em silêncio: se o primeiro item sozinho já
  passa do teto, devolve lista vazia e o motivo.

### 5. Provedor LLM (`provedor-llm.ts`, novo)

- Interface `ProvedorLLM` como no doc. `ProvedorGroq` via `fetch` para
  `https://api.groq.com/openai/v1/chat/completions`, modelo
  `llama-3.3-70b-versatile`, `response_format: {type:'json_object'}`,
  timeout 8s (AbortController), temperatura 0.1.
- `criarProvedorDoAmbiente()`: sem `process.env.GROQ_API_KEY` → `null`.
- `montarPromptPlano(mensagem, estado)`: system prompt curto com o catálogo
  de ações (nomes e campos do `AcaoPlano`), a lista atual (rótulos e
  quantidades), o contexto (último item, orçamento, ocasião pendente) e a
  instrução de responder **só** o JSON do plano. Sem dado pessoal.
- A saída é `unknown`: quem valida é o `planoAcoesSchema`, no interpretador.

### 6. Interpretador (`interpretador.ts`, novo)

`planejar(mensagem, estado, base): PlanoDeAcoes | null` — determinístico.
Devolve `null` quando a mensagem é o caso comum que o pipeline atual já
resolve (aí `conversa.ts` segue o fluxo legado, intocado). Devolve plano
para:

a. **Desfazer**: `^(desfaz|desfazer|desfaca|volta (como estava|atras)|pode voltar)` → `[{tipo:'desfazer'}]`.
b. **Confirmação/estilo de ocasião pendente**: se `contexto.ocasiaoPendente`
   ou `contexto.propostaPendente` existe:
   - mensagem curta de estilo (`economica`, `caprichada`, `simples`,
     `pode ser simples`) → gera a proposta (ação `ocasiao` com estilo).
   - mensagem curta de confirmação (`sim`, `pode`, `pode montar`,
     `monta`, `monta ai`, `isso`, `fechado`, `bora`) com proposta pendente
     → `[{tipo:'adicionar', itens: proposta.itens}]` e limpa a pendência.
c. **Ocasião nova**: padrão `(churrasco|cafe da manha|festa|aniversario|
   compra da semana)` + pessoas (`para|pra N pessoas`, quando houver):
   sem estilo → `[{tipo:'ocasiao', ...}]` (o executor pergunta e pendura o
   contexto); com estilo na mesma frase → proposta direto.
d. **Orçamento**: `r$ N` ou `tenho N reais` + itens na frase →
   `[{tipo:'orcamento', tetoCentavos, itens}]` (itens via
   `lerItensDaLista`/`parsearMensagemRegras`).
e. **Categorias**: `quais categorias` / `que categorias` → `[{tipo:'categorias'}]`.
f. **Pergunta de existência**: `^(voces )?(vendem|tem|vende)\b` ou
   `^tem\b.+\?$` ou `^vc tem\b` → `[{tipo:'buscar', termo}]` com o termo
   limpo (sem o verbo nem o `?`).
g. **Total com mercado**: `e no <nome>?` ou `quanto fica no mercado <nome>`
   / `no <nome>` após um total → `[{tipo:'total', mercadoNome}]`.
   Mercado que não está na base → o executor responde com honestidade
   (lista os mercados comparados + o menor total atual).
h. **Referência pura**: remoção com alvo vago (`tira esse`, `tira isso`,
   `tira aquele`) → `[{tipo:'remover', referencia:{tipo:'ultimo'}}]`;
   `coloca/adiciona/poe/bota mais <numero>` **sem** produto depois →
   `[{tipo:'mudar_quantidade', referencia:{tipo:'ultimo'}, delta}]`
   (número via `lerNumero`, aceita extenso: dois, três...).
i. **Multi-ação**: divida a mensagem em segmentos por `,` e ` e ` quando
   houver **≥2 verbos de famílias diferentes** (remover / adicionar /
   trocar / total-comparar) ou um verbo + fecho de conta (`fecha a conta`,
   `ve onde fica mais barato`, `quanto fica`). Converta cada segmento com
   `parsearMensagemRegras` para `AcaoPlano` (`comparar_produto` sem item e
   `comparar_total` viram `{tipo:'total'}`). Lista de produtos sem verbo
   ("arroz e feijão") **não** é multi-ação: devolva null. Se algum segmento
   não converter com confiança, devolva null (o legado cuida da frase toda).

`interpretarComLLM(mensagem, estado, provedor)`: monta o prompt, chama o
provedor, valida com `planoAcoesSchema`; erro/timeout/schema inválido →
`null`. (Sem chave, nunca é chamado em produção; teste com fake.)

### 7. Executor (`executor.ts`, novo)

`executarPlano(base, estado, plano, opcoes): { estado, texto, cards,
avisos }`. Executa em ordem, reaproveitando `adicionarItens`,
`aplicarOperacao`, `resolverPedido`, `compararTotal`, `textoDoTotal`,
`faqDoSite`, `textoConversa` e as ferramentas novas. Regras:

- Só confirma no texto o que a ferramenta executou. Falha de uma ação é
  relatada e as outras continuam.
- Textos curtos e naturais (régua dos `textos-conversa.ts` atuais), e a
  **troca nomeia o item novo** pelo rótulo real ("Troquei: agora é Leite
  Desnatado 1 L."). O mesmo vale para `responderTroca` no `conversa.ts`
  (caminho legado): inclua o rótulo da linha nova no texto.
- `remover`/`trocar`/`mudar_quantidade` com referência ambígua (mais de uma
  linha possível) → pergunta curta, sem chute.
- `ocasiao` sem estilo → pergunta curta ("Você quer uma lista mais
  econômica ou prefere caprichar?") e grava `ocasiaoPendente`. Com estilo →
  proposta: lista os itens com quantidades, o total estimado dos itens com
  preço, avisa os sem preço, pergunta "quer que eu monte?" e grava
  `propostaPendente`.
- `orcamento` → usa `montarComOrcamento`; texto diz o total, o teto e o que
  ficou de fora com o motivo.
- `desfazer` → `aplicarDesfazer`; sem pilha → texto honesto ("Não tem
  nenhuma alteração para desfazer.").
- `total` com `mercadoNome` → casa o nome com os mercados da base
  (normalizado, nome ou shortName). Achou: total daquele mercado a partir
  de `compararTotal` (completo ou parcial, dizendo os faltantes). Não
  achou: diz que não acompanha esse mercado, lista os que acompanha e dá o
  menor total atual. Nunca inventa preço.
- Ao fim, atualiza o contexto: `ultimaLinhaId`, `ultimoTermoMencionado`
  (em `buscar`), limpa pendências resolvidas.

### 8. Integração (`conversa.ts`, `route.ts`, `textos-conversa.ts`)

- `processarConversa` continua **síncrona e determinística** com a mesma
  assinatura. Dentro de `responderMensagem`: antes do fluxo atual, chame
  `planejar(...)`; se vier plano, execute com o executor e monte a resposta
  com `montarResposta` (`modo: 'deterministico'`). Se `null`, fluxo legado
  intocado.
- **Contexto e desfazer valem também para o fluxo legado e para os cliques**
  (`editar_lista`, `escolher_opcao`): em `processarConversa`, compare as
  linhas antes/depois de qualquer caminho e aplique
  `atualizarContextoAposMutacao` (rótulo curto a partir da ação: "adicionei
  itens", "removi um item", "ajustei sua lista", "limpei a lista"). O
  `desfazer` precisa desfazer também o que foi feito por clique.
- Correção pontual em `linhasDoAlvo` (`conversa.ts`): hoje o sinônimo
  canônico ("aipim") só casa com linha `sem_preco`. Faça casar também com
  linha `resolvido` cujo `pedido.termo` seja sinônimo/variante do mesmo
  canônico, ou cujo nome do produto contenha o nome canônico. Sem afrouxar
  os casos ambíguos atuais.
- `textos-conversa.ts`:
  - `textoDoTotal`: quando houver linha `sem_preco` (ou pendente) na lista,
    acrescente o aviso de que ela está fora do total. Hoje o total sai sem
    esse aviso.
  - `textoConversa`: novo subtipo `correcao_vaga` — "Poxa, desculpa. Me
    diz o que você queria no lugar — ou fala 'desfaz' que eu volto a
    última alteração."
- `papo.ts` (robustez do fallback, não é a estratégia — é o chão):
  - elogio/reação: some `perfeito`, `otimo`, `maravilha`, `excelente` às
    frases inteiras de reação.
  - nome: `meu nome e <nome>` aceita nome com mais de uma palavra
    (capture até o fim, sem pontuação); o texto usa o primeiro nome.
  - despedida composta: `tchau, ate mais` (partes separadas por vírgula,
    todas de despedida/saudação) → `tchau`.
  - correção vaga: `nao era isso (que eu queria)` → subtipo
    `correcao_vaga`.
- `parser-regras.ts`: some `quanto (vou gastar|gastar|fica|ficou|deu|sai)`
  às expressões de total em `lerPergunta`/`PERGUNTA_DE_TOTAL`, sem quebrar
  "quanto fica no mercado X" (esse é do interpretador, item 6g — garanta
  que o interpretador roda antes e intercepta quando há nome de mercado).
- `route.ts`: passe a usar `processarConversaAsync` (nova, em
  `conversa.ts`): se `criarProvedorDoAmbiente()` for `null`, ela é idêntica
  à síncrona. Com provedor: roda o síncrono primeiro; se a interpretação
  foi `nao_entendi` ou a confiança do parser < 0.6, tenta
  `interpretarComLLM`; plano válido → executor com `modo: 'llm'`; qualquer
  falha → resposta síncrona. Latência total medida com `performance.now()`.
- Medição: estenda `RastroConversa` com `medicao?: { latenciaMs: number;
  origemPlano: 'regras' | 'llm' | 'fallback'; tokensEntrada: number | null;
  tokensSaida: number | null }` e inclua `medicao` no desfecho do
  `registro-conversa.ts` quando presente (campo aditivo no jsonb, sem
  quebrar `RegistroConversa` atual — os testes de paridade precisam
  continuar verdes). `REVISAO_DO_MOTOR` sobe para `regras-3`.

### 9. Cliente

Confira `src/mavi/cliente.ts` e o componente da Mavi: o estado precisa
fazer ida-e-volta **sem perder** o campo `contexto` (ele viaja dentro de
`EstadoMavi`). Se algo reconstrói o estado campo a campo, ajuste para
preservar o objeto inteiro. Não mude a interface visual.

## Testes que você deve criar (além de fazer a suíte nova passar)

- `contexto.test.ts`: resolver referência (último, termo, ambígua),
  empilhar/restaurar desfazer (máx. 10), contexto ausente = padrão.
- `interpretador.test.ts`: um caso por letra (a–i) do item 6, incluindo os
  negativos (lista de produtos não vira multi-ação; segmento duvidoso →
  null).
- `executor.test.ts`: multi-ação completa ("tira o café, coloca dois
  leites e vê onde fica mais barato" sobre a fixture), desfazer após
  clique (`editar_lista`), ocasião (pergunta → estilo → proposta →
  confirmação adiciona), orçamento com item fora, total em mercado
  inexistente sem invenção.
- `provedor-llm.test.ts`: fake provedor devolvendo plano válido/inválido;
  sem chave → `criarProvedorDoAmbiente()` é null (garanta o ambiente do
  teste sem a variável); plano inválido → fallback.

## Portão final (rode tudo e reporte os números reais)

`npm test` (suíte completa, incluindo a conversacional), `npm run
typecheck`, `npm run lint` nos arquivos tocados, `npm run build`,
`npm run test:e2e`. Piso: unitários sem regressão (só a falha pré-existente
do clube em `src/indice-busca.test.ts`), bateria cega ≥131/132, e2e 62/62.

Não faça commit nem push. Deixe o working tree com as mudanças e um
relatório `RELATORIO-CONVERSACIONAL.md` na raiz com: o que foi
implementado por módulo, números reais dos testes (antes/depois da suíte
conversacional), desvios deste brief e limitações restantes.
