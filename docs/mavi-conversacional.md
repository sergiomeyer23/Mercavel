# Mavi conversacional — arquitetura (Fase 3)

Decisão do Sérgio (30/12/2026): a conversa é **não determinística** (um LLM
interpreta linguagem livre) e a escrita é **determinística** (item, preço e
total só mudam por ferramentas fechadas e validadas). Este documento descreve
os módulos, os contratos e o que fica de fora até a chave da Groq existir.

## Auditoria do motor atual (Fases 0–2) — limitações e causas

1. **Uma ação por mensagem, por contrato.** `SaidaParser.acao` é um enum único
   (`contratos.ts`) e `responderMensagem` (`conversa.ts`) despacha um `switch`
   com exatamente um handler. "Tira o café, coloca dois leites e vê onde fica
   mais barato" é impossível por desenho, não por falta de regra.
2. **Sem estado de conversa.** `EstadoMavi` guarda só linhas e clubes. Não há
   histórico, último produto mencionado, preferências nem pilha de desfazer.
   Referências ("tira esse", "e no Festval?", "volta como estava") não têm
   onde se resolver: `linhasDoAlvoOuUltima` chuta a última linha.
3. **Papo é lista fechada de frases ancoradas.** `papo.ts` e
   `classificador-intencao.ts` casam a frase inteira com regex `^...$`.
   "Perfeito." não está em nenhuma lista (o elogio tem "muito bom", "show",
   mas não "perfeito"), cai no parser de itens e vira produto não encontrado.
   Qualquer variação de redação quebra do mesmo jeito.
4. **FAQ é lista fechada de 8 regex.** `faqDaMensagem` cobre 8 perguntas;
   "quais categorias vocês têm?" e "vocês vendem pia?" não têm para onde ir —
   não existe ferramenta de categorias nem de busca-com-resposta-negativa.
5. **Ocasião não existe como conceito.** `lerLista` detecta prosa com
   "churrasco/pessoas" e devolve os itens conhecidos com confiança 0,45, sem
   pergunta de esclarecimento e sem proposta: "café da manhã" vira tentativa
   de item genérico.
6. **Resposta é template por ação.** `textos-conversa.ts` monta o texto a
   partir da ação executada; sem contexto, a variação é limitada e a Mavi não
   confirma múltiplas operações de uma vez.
7. **Sem medição de custo.** O registro (`registro-conversa.ts`) não tem
   latência, tokens nem custo: não dá para saber quanto uma conversa custa.

## Módulos da Fase 3

```
mensagem
  │
  ▼
┌────────────────────┐   regras resolvem com confiança? ── sim ──┐
│ Interpretador      │                                          │
│ (intencao.ts)      │   não / ambíguo                          │
│                    │        ▼                                 │
│                    │   ┌──────────────┐   sem chave/falha      │
│                    │   │ LLM (Groq)   │ ───────────────┐       │
│                    │   │ plano JSON   │                │       │
│                    │   └──────────────┘                ▼       ▼
│                    │        │                    motor de regras atual
│                    │        ▼                    (fallback total)
│                    │   validação zod do plano
└────────────────────┘        │
                              ▼
                    PlanoDeAcoes (1..N ações tipadas)
                              │
                              ▼
┌────────────────────┐   ┌─────────────────────┐
│ Contexto           │◄─►│ Executor            │
│ (contexto.ts)      │   │ (executor.ts)       │
│ sessão, referên-   │   │ chama ferramentas,  │
│ cias, preferências,│   │ confirma cada ação, │
│ pilha de desfazer  │   │ monta o texto a     │
└────────────────────┘   │ partir dos fatos    │
                         └─────────────────────┘
                              │
                              ▼
                    Ferramentas (ferramentas.ts)
                    busca, categorias, mercados, add, remove,
                    quantidade, troca, lista, comparar, total,
                    sugestão, desfazer — determinísticas
```

### PlanoDeAcoes (`plano-acoes.ts`)

A unidade que o interpretador (regras ou LLM) produz e o executor consome:

```ts
type AcaoPlano =
  | { tipo: 'adicionar'; itens: ItemParser[] }
  | { tipo: 'remover'; referencia: ReferenciaItem }
  | { tipo: 'trocar'; referencia: ReferenciaItem; destino: string; preferencia?: 'mais_barato' | 'outra_marca' }
  | { tipo: 'mudar_quantidade'; referencia: ReferenciaItem; delta?: number; quantidade?: number }
  | { tipo: 'buscar'; termo: string }
  | { tipo: 'comparar' }
  | { tipo: 'total' }
  | { tipo: 'categorias' }
  | { tipo: 'mercados' }
  | { tipo: 'faq'; faqId: FaqId }
  | { tipo: 'papo'; subtipo: string }
  | { tipo: 'ocasiao'; ocasiao: string; pessoas: number | null; estilo?: 'economica' | 'caprichada' }
  | { tipo: 'orcamento'; tetoCentavos: number }
  | { tipo: 'desfazer' }
  | { tipo: 'esclarecer'; pergunta: string }

type ReferenciaItem =
  | { tipo: 'termo'; termo: string }
  | { tipo: 'ultimo' }        // "tira esse", "coloca mais dois"
  | { tipo: 'mencionado' }    // último produto discutido fora da lista
```

O plano inteiro é validado por schema zod (`planoAcoesSchema`) antes de
executar. Plano inválido do LLM = descarte e fallback para as regras.

### Interpretador (`interpretador.ts`)

1. Roda o pipeline atual (classificador + parser de regras).
2. Se a saída tem confiança alta e cobertura total, usa direto — **sem chamar
   o modelo** (custo zero na maioria das mensagens simples).
3. Senão, se houver provedor LLM configurado, pede o plano ao modelo com o
   contexto resumido (lista atual, último item, preferências) e o catálogo de
   ferramentas. Valida, executa.
4. Sem provedor, com erro, timeout ou teto estourado: usa a saída das regras
   como hoje. `modo` da resposta continua `deterministico` nesse caso; com
   plano do LLM executado, `modo: 'llm'`.

### Provedor LLM (`provedor-llm.ts`)

Interface trocável:

```ts
interface ProvedorLLM {
  nome: string
  gerarPlano(entrada: EntradaPlano): Promise<{ plano: unknown; latenciaMs: number; tokensEntrada: number; tokensSaida: number }>
}
```

Implementação Groq: `POST https://api.groq.com/openai/v1/chat/completions`,
modelo `llama-3.3-70b-versatile`, `response_format: json_object`, chave de
`GROQ_API_KEY` (ambiente, nunca no código nem no cliente). Sem a variável, o
provedor é `null` e o interpretador nem tenta. Timeout curto (8s) e um teto
diário simples por processo protegem o custo; estourado = fallback.

### Contexto (`contexto.ts`)

Vive dentro de `EstadoMavi.contexto` (campo novo, **opcional** no schema —
estado antigo sem ele continua válido):

```ts
interface ContextoMavi {
  ultimaLinhaId: string | null        // alvo de "tira esse", "mais dois"
  ultimoTermoMencionado: string | null // produto de busca/pergunta recente
  preferencias: { marca: string | null; mercado: string | null; estiloOcasiao: ... }
  orcamentoCentavos: number | null
  ocasiaoPendente: { ocasiao: string; pessoas: number | null } | null
  desfazer: { rotulo: string; linhas: LinhaMavi[] }[]  // pilha, máx. 10
}
```

Toda mutação da lista empilha o estado anterior das linhas (com rótulo
legível: "adicionei leite"). `desfazer` desempilha. Nada pessoal é guardado:
nome que a pessoa disser não entra no contexto nem no registro.

### Executor (`executor.ts`)

Executa as ações do plano **em ordem**, cada uma por uma ferramenta
determinística, e só confirma no texto o que a ferramenta confirmou. Falha de
uma ação não cancela as outras: o texto relata as duas coisas ("Tirei o café.
O leite não entrou porque..."). Referências são resolvidas contra o contexto
antes de chamar a ferramenta; ambiguidade real (dois itens parecidos) volta
como pergunta curta, não chute.

### Ferramentas (`ferramentas.ts` — ampliação)

As atuais (`aplicarOperacao`, `compararTotal`, `linhaCard`, `faqDoSite`,
`produtoComparado`, `maioresDiferencas`) ganham:

- `buscarProdutos(base, termo)` — search_products: candidatos do catálogo com
  menor preço, ou lista vazia (base do "vocês vendem X?" honesto).
- `listarCategorias(base)` — get_categories: categorias canônicas com
  contagem de produtos da base.
- `listarMercados(base)` — get_markets: mercados com data da última coleta.
- `sugerirParaOcasiao(base, ocasiao, pessoas, estilo)` — suggest_products:
  proposta de itens do dataset canônico + catálogo, com quantidades por
  pessoa; **proposta, não adição**.
- `montarComOrcamento(base, itens, teto)` — monta dentro do teto pelo menor
  preço e devolve o que ficou de fora e por quê.

### Ocasiões e orçamento

"Quero fazer um churrasco pra cinco pessoas" → ação `ocasiao` sem estilo →
**uma** pergunta curta ("mais econômica ou caprichar nas carnes?") e o
contexto guarda a ocasião pendente. A resposta seguinte ("econômica") gera a
proposta com itens e quantidades; a adição só acontece com a confirmação
("pode montar"). Orçamento vira `orcamentoCentavos` no contexto e a montagem
respeita o teto com preços reais, dizendo o que ficou de fora.

### Resposta

O texto é montado pelo executor a partir dos **fatos** das ferramentas
(itens que entraram, saíram, totais), usando os modelos de
`textos-conversa.ts` (humanizer como régua: curto, variado, sem repetir
instrução). O LLM nunca escreve o texto final de confirmação de escrita —
quem confirma é a ferramenta.

### Medição

O registro ganha `medicao` opcional no desfecho: `{ latencia_ms,
origem_plano: 'regras' | 'llm' | 'fallback', tokens_entrada, tokens_saida,
custo_estimado_centavos }`. Sem LLM, tokens/custo são `null` (não inventar).
A coluna nova no Supabase é aditiva no `desfecho` jsonb — nenhuma migração
destrutiva.

## O que fica pendente da chave da Groq

- Qualidade semântica plena: sinônimos livres, prosa bagunçada, referências
  complexas e multi-intenção em linguagem muito livre. Os casos da suíte de
  evals marcados `requerLLM` rodam e são pulados sem a chave, listados no
  relatório — nunca simulados.
- Tudo o mais (contexto, desfazer, ocasiões com pergunta, orçamento,
  categorias, multi-ação por regras) funciona e é testado sem a chave.

## Fora de escopo desta fase

- Streaming de resposta, voz, personalização entre sessões (o contexto vive
  na sessão, como a lista).
- Troca de provedor além da interface (Groq é o provedor decidido).
