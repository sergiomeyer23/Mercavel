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

| Medição                                        | Passou | Falhou | Pendentes (LLM) |
| ---------------------------------------------- | ------ | ------ | --------------- |
| Antes (motor atual, baseline 31/12)            | 60     | 32     | 15              |
| Depois — motor de regras (fallback, sem chave) | **92** | **0**  | 15              |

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

## 5. Medição com o LLM ao vivo (Groq) — RODADA em 31/12/2026

Histórico curto do destrave: as duas primeiras tentativas travaram no
cartão de aprovação do conector (expirou sem resposta). Aprovado o
cartão, veio um 403 que **não era a chave**: era o Cloudflare da Groq
barrando o User-Agent padrão do Python (erro 1010). O helper do
conector foi corrigido (UA de navegador) e `groq.py models` respondeu 200. A chave do Sérgio estava certa o tempo todo. A lição está
registrada no `CONNECTOR.md` do `custom.groq`.

**Achado que muda o modelo:** a lista `/models` desta conta tem 11
modelos e **não inclui o `llama-3.3-70b-versatile`** — chamar o modelo
configurado em produção devolve 404 `model_not_found`. A medição ao
vivo rodou então com **`openai/gpt-oss-120b`**, o modelo de chat mais
forte que a conta alcança, pela ponte `scripts/ponte-groq-eval.py`
(mesmo surrogate do conector; o helper oficial segue fixo no llama).
Os números de LLM abaixo são do gpt-oss-120b; os do llama seguem sem
medição até a conta ter acesso a ele.

Harness: `src/mavi/evals-conversacionais-llm.test.ts` (opt-in
`MAVI_EVAL_LLM=1`, fora do `npm test` comum e do CI), avaliador
compartilhado com a suíte determinística em
`evals-conversacionais/verificar.ts`, dados crus completos em
`evals-conversacionais/resultado-ao-vivo.json`. Três medições, na
mesma suíte (106 casos):

### 5.1 Regras sozinhas nos 15 `requerLLM`: 9/15

Os 15 casos marcados como "dependem do LLM" rodados no motor de regras
atual: **9 passam, 6 falham** (qtd-dobra, qtd-so-um-agora,
rem-ultimo-adicionado, rem-esse-nao-outro-sim, troca-quantidade-junto,
multi-limpa-e-comeca). Parte dos "pendentes de LLM" o fallback já
resolve — a marcação estava pessimista. Nas dimensões desses 15:
entidade 15/21 turnos, contexto 3/9 turnos (é onde as regras quebram:
referência e quantidade relativa).

### 5.2 Híbrido de produção (como está hoje): 100/106, com ZERO chamadas ao LLM

`processarConversaAsync` com o provedor ativo na suíte inteira: o
portão `precisaDoModelo` (só chama o modelo quando o parser responde
`nao_entendi` ou confiança < 0,6) **não abriu nenhuma vez**. As 6
falhas são parses confiantes e errados das regras, que nunca chegam ao
modelo. Placar idêntico ao das regras: 100/106 (nos 15: 9/15).
Dimensões: intenção 32/32, ferramenta 1/1, entidade 102/108, texto
44/44, contexto 46/52. Grounding: 8/8 casos, 0 violações de
`textoNaoContem`.

**Achado de arquitetura: com o portão atual, a camada LLM não muda o
placar nesta suíte — erro confiante de regra não paga modelo.**

### 5.3 LLM forçado (toda frase pelo modelo): 57/65 medidos antes da cota diária

Mesmos passos do ramo LLM do `processarConversaAsync`, sem o portão
(plano inválido ou falha do provedor cai para as regras, como em
produção). A rodada parou na cota do plano gratuito: **100
requisições/dia por modelo (RPD)**. Foram 98 chamadas com sucesso e 9
erros 429 em 3 rodadas (a original + 2 de completamento após o reset
da janela, que libera aos poucos); **41 casos ficaram sem rodar**
(comparar 1/9 medidos, multi 0/8, ocasião 0/8, robustez 0/10,
grounding 0/8). Nada foi forçado além da cota.

Nos 65 casos medidos, comparando os mesmos casos nos dois modos:

| Modo                       | Passou | Falhou |
| -------------------------- | ------ | ------ |
| Regras (híbrido)           | 60/65  | 5      |
| LLM forçado (gpt-oss-120b) | 57/65  | 8      |

Os conjuntos de falha são quase disjuntos, e a leitura é clara:

- **O LLM consertou os 4 erros reais das regras que ele de fato
  interpretou**: qtd-dobra ("dobra isso"), qtd-so-um-agora,
  rem-ultimo-adicionado e rem-esse-nao-outro-sim — justamente
  quantidade relativa e referência, o buraco das regras (5.1).
- **O LLM quebrou 7 casos que as regras acertavam**, quase todos de
  papo/FAQ: papo-nome-sergio, papo-quem-te-criou, papo-to-com-fome,
  papo-como-nao-sabe, papo-nao-era-isso, faq-e-gratis e
  rem-tira-da-lista-vago. No caminho do plano, a intenção sai
  "indefinido" ou errada onde a regra tem atalho determinístico
  (nome próprio, FAQ, reação) — o plano não cobre esses subtipos tão
  bem quanto o classificador de papo.
- troca-quantidade-junto falhou nos dois modos, mas no forçado ele é
  **contaminado**: nas 3 rodadas, as chamadas dele caíram no 429 e o
  caso rodou 100% no fallback. Não conta como medição de LLM.

Dimensões do forçado (65 casos): intenção 17/23 turnos, ferramenta
1/1, entidade 74/77, texto 15/18, contexto 33/37. Nos 15 `requerLLM`,
6 rodaram no forçado: **5/6 para o LLM contra 1/6 das regras** nos
mesmos 6.

Grounding ao vivo: nos 65 medidos, **0 violações de
`textoNaoContem`**; mas os 8 casos da categoria grounding estão entre
os 41 não rodados — a taxa de invenção do LLM na categoria dedicada
segue sem medição (a das regras/híbrido é 8/8, seção 5.2).

Custo e latência reais (98 chamadas com sucesso, campo `usage` da
API): **latência média 1.195 ms, pior 2.040 ms** por chamada (inclui
subida da ponte Python e rede; o tempo puro de API no `usage` ficou
em ~0,2–0,4 s nas sondagens); **71.961 tokens de entrada + 18.156 de
saída** no total; **1.430 tokens por conversa** que usou o LLM.

### 5.4 O que falta medir (e as decisões que destravam)

1. **41 casos do forçado** (multi-intenção, ocasião/orçamento,
   robustez e grounding): rodar
   `MAVI_EVAL_LLM=1 MAVI_EVAL_COMPLETAR=1 npx vitest run src/mavi/evals-conversacionais-llm.test.ts -t "LLM forçado"`
   após o reset da cota diária (100 req/dia/modelo), ou subir o plano
   da Groq. O harness mescla com o JSON existente.
2. **O modelo de produção**: liberar o `llama-3.3-70b-versatile` nesta
   conta, trocar o modelo configurado, ou adotar o gpt-oss-120b como
   o modelo medido — decisão do Sérgio.
3. **O portão `precisaDoModelo`**: considerar abrir também para
   parses de ações sensíveis (quantidade, remoção, troca) ou de baixa
   margem — sem isso, o ganho medido em 5.3 não aparece em produção.
   E o caminho inverso: papo/FAQ talvez deva ficar nas regras mesmo
   com o modelo disponível (5.3). Decisão de produto, não tomada aqui.

## 6. Limitações restantes e próximos passos

1. **Medição ao vivo: rodada** (seção 5) — placar regras × LLM
   medido com o gpt-oss-120b; restam os 41 casos do modo forçado
   (cota diária) e a decisão sobre o modelo de produção (5.4).
2. **(Sérgio, manual no painel)** Criar a variável `GROQ_API_KEY` no
   ambiente da Vercel (prévia/produção). Sem ela, a Mavi publicada roda
   100% no fallback determinístico — que é o comportamento medido acima
   (92/92 nos casos determinísticos). O código não muda: a leitura é
   `process.env.GROQ_API_KEY`, como decidido.
3. Qualidade semântica plena (sinônimo livre, prosa muito bagunçada)
   está parcialmente medida (5.3): falta a cauda da suíte no modo
   forçado (5.4, item 1). O teto diário do provedor é por processo
   serverless (proteção simples de custo, não cota exata) — e a cota
   que de fato mordeu foi a da Groq: 100 requisições/dia por modelo
   no plano gratuito.
4. `desfazer` cobre até 10 alterações por sessão; contexto vive na
   sessão, como a lista (sem personalização entre sessões, por desenho).
5. Push para a branch `feat/mavi-deterministica` segue o fluxo das
   rodadas anteriores (conector, com o cartão do Sérgio). Nada foi
   publicado em produção; PR #4 continua rascunho.
