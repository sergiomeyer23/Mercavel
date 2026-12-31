# Relatório — Mavi conversacional (Fase 3)

Missão do Sérgio (31/12/2026): transformar a Mavi numa assistente
genuinamente conversacional, com a arquitetura decidida por ele em 30/12:
conversa interpretada por LLM (Groq, Llama 3.3 70B) e escrita sempre
determinística, validada por ferramentas. Nada em produção, sem merge,
PR #4 segue rascunho.

## 1. Limitações arquiteturais encontradas (auditoria, com causa)

Documento completo: `docs/mavi-conversacional.md`. Resumo:

1. **Uma ação por mensagem, por contrato.** `SaidaParser.acao` era um enum
   único e `conversa.ts` despachava um `switch` com um handler só.
   Multi-intenção era impossível por desenho.
2. **Sem estado de conversa.** `EstadoMavi` guardava só linhas e clubes:
   sem histórico, sem último item mencionado, sem preferências, sem
   desfazer. "Tira esse", "e no Festval?", "volta como estava" não tinham
   onde se resolver.
3. **Papo = lista fechada de frases ancoradas** (`papo.ts`,
   `classificador-intencao.ts`, regex `^...$`). "Perfeito." não estava em
   lista nenhuma e virava produto não encontrado.
4. **FAQ = 8 regex fixas.** "Quais categorias vocês têm?" e "Vocês vendem
   pia?" não tinham ferramenta para onde ir.
5. **Ocasião não existia como conceito.** "Café da manhã" e "churrasco
   para cinco pessoas" viravam tentativa de item, sem pergunta de
   esclarecimento e sem proposta.
6. **Resposta = template por ação**, sem contexto: confirmações genéricas
   ("Pronto, ajustei sua lista.") que não nomeiam o que mudou.
7. **Sem medição de custo**: o registro não tinha latência, tokens nem
   origem da interpretação.

## 2. O que foi implementado (módulo a módulo)

- **`plano-acoes.ts`** — `PlanoDeAcoes`: lista de 1..N ações tipadas
  (adicionar, remover, trocar, mudar_quantidade, buscar, comparar, total
  com mercado opcional, categorias, mercados, faq, papo, ocasião,
  orçamento, desfazer, esclarecer), com `planoAcoesSchema` zod validando
  qualquer plano antes de executar. `ReferenciaItem`: termo | ultimo |
  mencionado.
- **`contexto.ts`** — Context Manager: `EstadoMavi.contexto` (campo novo,
  opcional no schema; estado antigo continua válido) com última linha,
  último termo mencionado, orçamento, ocasião pendente, proposta pendente
  e **pilha de desfazer** (máx. 10 snapshots, com rótulo). Toda mutação —
  conversa ou clique (`editar_lista`, `escolher_opcao`) — empilha o
  estado anterior. Nome de pessoa nunca é gravado no contexto.
- **`interpretador.ts`** — `planejar()` determinístico: desfazer,
  confirmação/estilo de ocasião pendente, ocasião nova, orçamento,
  categorias, pergunta de existência ("vocês têm X?"), total com mercado
  nomeado, referência pura ("tira esse", "coloca mais dois") e
  **multi-ação** (segmentação por verbos de famílias diferentes; lista de
  produtos sem verbo NÃO vira multi-ação). Sem plano confiante, devolve
  `null` e o fluxo legado roda intocado. `interpretarComLLM()` valida a
  saída do modelo no schema; inválida = descarte.
- **`provedor-llm.ts`** — interface `ProvedorLLM` trocável +
  `ProvedorGroq` (POST api.groq.com, `llama-3.3-70b-versatile`,
  `response_format: json_object`, temperatura 0.1, timeout 8s, teto
  diário por processo). `criarProvedorDoAmbiente()` lê
  `process.env.GROQ_API_KEY`; **sem a variável, devolve null e o sistema
  inteiro roda nas regras**. Prompt leva só lista atual, contexto e a
  frase — sem dado pessoal.
- **`executor.ts` / `executor-edicao.ts` / `textos-plano.ts`** — executa
  o plano em ordem, cada ação por ferramenta determinística, e só
  confirma o que a ferramenta confirmou. Falha de uma ação é relatada e
  as outras continuam. Referência ambígua vira pergunta curta. A troca
  nomeia o item novo pelo rótulo real ("Troquei: agora é Leite
  Desnatado 1 L."), nos dois caminhos (plano e legado).
- **`ferramentas-busca.ts` + `ocasioes.ts`** — `buscarProdutos`
  (search_products honesto: sem candidato = não tem), `listarCategorias`,
  `listarMercados` (com data da última coleta), modelos de ocasião
  (churrasco, café da manhã, festa, semana; variantes econômica e
  caprichada, quantidades por pessoa) e `montarComOrcamento` (inclui
  enquanto couber no teto, diz o que ficou de fora e por quê; item sem
  preço fica fora com o motivo).
- **Ocasiões no fluxo da especificação**: sem estilo → UMA pergunta curta
  (econômica × caprichada) e a ocasião fica pendente no contexto; com
  estilo → proposta fundamentada no catálogo; **só adiciona após a
  confirmação** do usuário.
- **`conversa.ts`** — `processarConversa` síncrona e determinística com a
  mesma assinatura (fluxo legado preservado); nova
  `processarConversaAsync`: roda as regras primeiro e só chama o modelo
  quando a leitura foi fraca (`nao_entendi` ou confiança < 0,6); plano
  válido substitui a resposta com `modo: 'llm'`; qualquer falha volta
  para a resposta das regras (`origemPlano: 'fallback'`). Correção em
  `linhasDoAlvo`: sinônimo canônico ("aipim") agora casa também com linha
  resolvida do catálogo, não só `sem_preco`.
- **`papo.ts` / `parser-regras.ts` / `textos-conversa.ts`** (robustez do
  fallback): reações "perfeito/ótimo/maravilha/excelente", nome com mais
  de uma palavra, despedida composta, subtipo `correcao_vaga` ("Não era
  isso que eu queria."), "quanto vou gastar/fica/deu" como total,
  "compara os preços" como total da lista (não produto chamado "preços")
  e `textoDoTotal` avisando os itens sem preço fora do total.
- **Medição**: `RastroConversa.medicao` (`latenciaMs`, `origemPlano`,
  tokens) entra no desfecho do registro como campo aditivo do jsonb;
  `REVISAO_DO_MOTOR` subiu para `regras-3`. Sem LLM, tokens são `null`
  (não inventados).
- **Cliente**: o `contexto` viaja dentro de `EstadoMavi` na ida e volta,
  sem mudança visual.

Correções feitas na conferência final (pós-implementação): import
inexistente em `conversa.ts` e fusão de atributos conflitantes no
executor ("leite integral desnatado") — os dois pegos pelo typecheck e
por teste do próprio executor, corrigidos na causa.

## 3. Resultados reais dos testes

### Suíte nova de evals conversacionais (107 casos, `src/mavi/evals-conversacionais/`)

| Medição | Passou | Falhou | Pendentes (LLM) |
|---|---|---|---|
| Antes (motor atual, baseline 31/12) | 60 | 32 | 15 |
| Depois — motor de regras (fallback, sem chave) | **92** | **0** | 15 |

Os 15 casos `requerLLM` (multi-intenção em linguagem muito livre, "dobra
isso", "anota aí", typo "leiti", prosa longa etc.) continuam na suíte,
pulados e listados — ver item 5 sobre a medição ao vivo.

Categorias medidas: papo 12, sobre/FAQ 10, adicionar 14, quantidade 8,
remover/referências 12, trocar 8, comparar/total 8, multi-intenção 8,
ocasião/orçamento 8, robustez 10, grounding 8. Taxa de informação
inventada nos casos de grounding: **zero** (preço só do catálogo, mercado
inexistente respondido com honestidade, total parcial nunca apresentado
como completo).

Nota de medição: durante a conferência, o verificador da suíte foi
corrigido para identificar o item pelo produto resolvido (rótulo do
card), não pelo texto digitado — "arros" resolve para Arroz e o
verificador antigo marcava falha onde o motor acertou. Nenhum caso nem
expectativa foi alterado.

### Portão completo (rodado em 31/12/2026, nesta cópia)

- **Unitários: 1038 passaram, 1 falha** — só a pré-existente do clube em
  `src/indice-busca.test.ts` (mesma da main, fora do escopo).
- **Bateria cega: 131/132** (a falha é a autocontradição conhecida do
  gabarito, E2-05 "detergnte").
- **Typecheck: limpo. Lint: limpo nos arquivos tocados. Build: ok.**
- **E2E: 63/63 passaram** (a suíte cresceu de 62 para 63 testes; nenhum
  quebrou).

## 4. Arquivos modificados/criados

Novos: `src/mavi/plano-acoes.ts`, `contexto.ts` (+teste),
`interpretador.ts` (+teste), `executor.ts`, `executor-edicao.ts`
(+teste do executor), `provedor-llm.ts` (+teste), `ocasioes.ts`,
`ferramentas-busca.ts` (+teste), `textos-plano.ts`, `alvo-da-lista.ts`,
`edicao-de-linha.ts`, `src/mavi/evals-conversacionais/casos.ts`,
`src/mavi/evals-conversacionais.test.ts`, `docs/mavi-conversacional.md`,
`BRIEF-CONVERSACIONAL.md`, este relatório.

Alterados: `contratos.ts` (contexto opcional + schema da linha extraído),
`conversa.ts`, `parser-regras.ts`, `papo.ts`, `textos-conversa.ts`,
`registro-conversa.ts`, `rastro-conversa.ts`,
`src/app/api/mavi/conversa/route.ts` (usa a versão async).

## 5. Medição com o LLM ao vivo (Groq) — BLOQUEADA por aprovação

O Sérgio cadastrou a chave no cofre em 31/12/2026 (conector
`custom.groq`). O helper do conector foi criado
(`~/workspace/custom-connectors/custom.groq/bin/groq.py`, comandos
`models` e `plano`, credencial só via surrogate do `dynamic_credentials`,
host único api.groq.com) e o harness de eval ao vivo está desenhado para
rodar a mesma suíte de 107 casos por `processarConversaAsync` com o
provedor injetado pela ponte do conector, medindo latência e tokens por
conversa.

**A primeira chamada (`groq.py models`) não completou: a requisição
saiu, mas o cartão de aprovação da conexão não foi respondido a tempo e
a chamada expirou (timeout).** Nenhum número ao vivo foi medido — nada
aqui é simulado. Para rodar a medição, basta o Sérgio aprovar o cartão
da conexão `custom.groq` quando ele aparecer na próxima tentativa.

**Segunda tentativa (31/12/2026, após o "Dispara a medição ao vivo e o
push pra branch" do Sérgio):** a chamada `groq.py models` foi refeita e
o cartão de aprovação da conexão `custom.groq` expirou de novo sem
resposta (`userConfirmationStatus: timed_out`). A frente de medição ao
vivo foi parada aí, sem nova tentativa: os 15 casos `requerLLM` seguem
pendentes e nenhum número ao vivo foi simulado. O destrave continua
sendo um gesto só: aprovar o cartão da conexão `custom.groq` quando ele
aparecer.

## 6. Limitações restantes e próximos passos

1. **(Sérgio)** Aprovar o cartão do conector `custom.groq` para a
   medição ao vivo dos 15 casos pendentes + placar regras × LLM.
2. **(Sérgio, manual no painel)** Criar a variável `GROQ_API_KEY` no
   ambiente da Vercel (prévia/produção). Sem ela, a Mavi publicada roda
   100% no fallback determinístico — que é o comportamento medido acima
   (92/92 nos casos determinísticos). O código não muda: a leitura é
   `process.env.GROQ_API_KEY`, como decidido.
3. Qualidade semântica plena (sinônimo livre, prosa muito bagunçada)
   só é mensurável com o item 1 feito. O teto diário do provedor é por
   processo serverless (proteção simples de custo, não cota exata).
4. `desfazer` cobre até 10 alterações por sessão; contexto vive na
   sessão, como a lista (sem personalização entre sessões, por desenho).
5. Push para a branch `feat/mavi-deterministica` segue o fluxo das
   rodadas anteriores (conector, com o cartão do Sérgio). Nada foi
   publicado em produção; PR #4 continua rascunho.
