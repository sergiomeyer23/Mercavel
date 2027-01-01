# Registro de conversas da Mavi

Cada mensagem mandada à Mavi vira uma linha com a frase, o que o motor entendeu
e o que ele fez. Serve para montar o dataset frase → interpretação correta das
próximas versões.

## Onde fica

Projeto Supabase do Mercavel, tabela `mavi_conversas` (seção 9 de
`supabase/schema.sql`). O site só insere; ninguém lê pela chave pública. A
leitura é do Sérgio, pelo Table Editor ou SQL Editor.

## Falta aplicar

1. Atualizar a página `/privacidade`: hoje ela diz que a lista não é enviada a
   nós. Isso vem antes de ligar a gravação.
2. ~~Rodar a seção 9 de `supabase/schema.sql` no SQL Editor~~ — aplicada em
   2026-12-31, com as verificações do fim dela passando.
3. Rodar a seção 10 de `supabase/schema.sql` (ou
   `supabase/migracao-10-quarentena-conversas.sql`) no SQL Editor e as
   verificações do fim dela. Sem a seção 10, a tabela não tem as colunas
   `revisao`/`motivo_filtro` e a quarentena não existe (a gravação segue
   normal, só não há fila de revisão).
4. Conferir na Vercel `NEXT_PUBLIC_SUPABASE_URL` e
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Sem elas a Mavi conversa normalmente e
   nada é gravado. Mudou variável, precisa de deploy novo.
5. Mandar uma mensagem no site e ver se a linha apareceu no Table Editor.

## Campos

| Campo           | O que é                                                                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`            | Identificador da linha, gerado pelo banco.                                                                                                                     |
| `criado_em`     | Data e hora do banco.                                                                                                                                          |
| `sessao_id`     | UUID aleatório guardado no navegador; liga mensagens da mesma conversa. `null` se não veio ou não é UUID.                                                      |
| `mensagem`      | Texto como a pessoa digitou (até 1000 caracteres).                                                                                                             |
| `intencao`      | `papo`, `pergunta`, `pedido_produto`, `comando_lista` ou `indefinido`.                                                                                         |
| `interpretacao` | `origem` (quem decidiu: `classificador`, `nome_exato` ou `regras`), `acao`, `subtipo`, `itens` (termo, quantidade, unidade, medida, marca, restrições) e alvo. |
| `desfecho`      | `entraram`, `alterados`, `removidos`, `barrados` (com motivo e alternativas), `avisos` e `resposta` (o texto da Mavi).                                         |
| `versao_motor`  | Versão do `package.json` mais a revisão das regras, ex.: `0.2.0+regras-2`.                                                                                     |
| `versao_base`   | Versão do catálogo usado para casar os produtos.                                                                                                               |
| `revisao`       | Estado na fila de quarentena (seção 10): `pendente`, `aprovada`, `descartada` ou `filtrada`. Toda linha nasce `pendente` ou `filtrada`; só o Sérgio muda.      |
| `motivo_filtro` | Por que o filtro marcou a linha (ex.: `pii_cpf,pii_email`). `null` quando nada foi mascarado.                                                                  |

Em `entraram`, o campo `estado` de cada item diz como ele entrou: `resolvido`
(casado no catálogo), `por_kg` (corte com preço por quilo), `ambiguo` (falta a
pessoa escolher) ou `sem_preco` (produto real do dataset canônico, sem casado no
catálogo; `produto_id` vem `null`). O que não é produto fica só em `barrados`.
O estado `sem_preco` existe a partir da revisão `regras-2`; antes dela, esses
pedidos apareciam em `barrados`.

Produtos reais que as pessoas pedem e a coleta ainda não tem:

```sql
select item ->> 'rotulo' as produto, count(*) as vezes
from mavi_conversas, jsonb_array_elements(desfecho -> 'entraram') as item
where item ->> 'estado' = 'sem_preco'
group by produto
order by vezes desc;
```

Motivos de `barrados`: `sem_candidato`, `marca_ausente`, `sem_estoque` e
`saiu_da_base`. Item interpretado que não aparece em nenhuma lista do desfecho
era papo no meio da lista, passou do limite de 60 linhas ou veio de uma pergunta
de preço respondida na hora, sem mexer na lista.

Mudou regra de interpretação? Suba `REVISAO_DO_MOTOR` em `registro-conversa.ts`,
para separar os registros antigos dos novos.

## Quarentena: da coleta ao treino

Nenhuma conversa vira treino direto. O funil é:

1. **Coleta** — toda mensagem vira linha, já com o filtro automático aplicado
   (abaixo).
2. **Quarentena** — a linha nasce `revisao='pendente'` (ou `'filtrada'`, se o
   filtro mascarou algo). As colunas `revisao`/`motivo_filtro` não são
   graváveis pela chave pública: o filtro do servidor escreve o veredito em
   `desfecho.filtro` e a trigger da seção 10 promove para as colunas.
3. **Revisão** — o Sérgio lê a fila e marca `aprovada` ou `descartada` (SQL
   abaixo, no SQL Editor).
4. **Dataset** — só linha `aprovada` entra na exportação de treino.

Fila de revisão, da mais antiga para a mais nova:

```sql
select criado_em, revisao, motivo_filtro, mensagem, intencao
from mavi_conversas
where revisao in ('pendente', 'filtrada')
order by criado_em;
```

Aprovar ou descartar uma linha (pelo `id`):

```sql
update mavi_conversas set revisao = 'aprovada' where id = '<uuid>';
update mavi_conversas set revisao = 'descartada' where id = '<uuid>';
```

### Filtro automático (`src/mavi/filtro-registro.ts`)

Roda na rota, depois do dedupe e só sobre a cópia gravada; a conversa com a
pessoa não muda. Regras:

- **Dado pessoal → mascara e marca `filtrada`.** CPF (formatado ou corrido,
  com dígitos verificadores conferidos), e-mail, telefone BR (formatado, com
  +55 ou corrido com DDD) e sequência longa de dígitos tipo cartão viram
  `[cpf mascarado]`, `[email mascarado]`, `[telefone mascarado]` ou
  `[numero mascarado]`, na mensagem e em qualquer eco dentro de
  `interpretacao`/`desfecho`. A frase mascarada continua ensinando
  interpretação, por isso mascara em vez de descartar.
- **Lixo estrutural e spam → nem grava.** Mensagem sem letra nem número
  (`!!! ???`), repetição extrema (mesmo caractere 12+ vezes, ou a mesma
  palavra em 80%+ da mensagem) e 3+ URLs na mesma mensagem são descartadas
  antes da gravação: não ensinam nada e são o vetor do flood.

## O que não é gravado

- Clique em opção, edição direta na lista e recálculo: só mensagem de texto.
- Nada enquanto `MAVI_ATIVA=0`.
- Rajada: mesma sessão e mesma mensagem (sem contar espaços extras) em menos de
  10 segundos viram uma linha só; fora da janela, grava normal. Mensagens sem
  `sessao_id` contam como uma sessão só. É o melhor esforço por instância da
  Vercel: instância nova não conhece o que a anterior viu. A regra está em
  `dedupe-registro.ts`.
- Lixo estrutural e spam, pelo filtro acima.
- IP, navegador, nome ou e-mail como campo. Dado pessoal digitado dentro da
  mensagem é mascarado pelo filtro antes de gravar (padrões conhecidos; o que
  escapar do padrão só a revisão pega, por isso a quarentena existe).

## Se a gravação falhar

A resposta já saiu. O erro aparece no log da Vercel como
`[mavi] conversa não registrada: ...`, sem o texto da conversa. A gravação roda
no `after()` do Next, com limite de 2 segundos, e não tenta de novo.

## Exportar para o dataset

Só conversa **aprovada** na revisão. No SQL Editor, rode a consulta e use
**Export → CSV**.

```sql
select criado_em, mensagem, intencao, interpretacao, desfecho, versao_motor
from mavi_conversas
where revisao = 'aprovada'
order by criado_em;
```

## Alerta de volume (flood)

A chave pública permite inserir linha falsa direto pela API, então volume
anormal é o sinal de flood. A leitura da tabela é só do Sérgio, por isso a
checagem é local, sobre uma exportação:

1. No SQL Editor, exporte os últimos dias (Export → CSV ou JSON):

```sql
select criado_em, sessao_id, revisao, motivo_filtro, mensagem, intencao
from mavi_conversas
where criado_em >= now() - interval '8 days'
order by criado_em;
```

2. Rode o verificador sobre o arquivo exportado:

```bash
node scripts/checar-volume-conversas.mjs <arquivo-exportado.csv>
```

Ele reporta as linhas do dia (fuso de São Paulo), o percentual de filtradas e
as sessões distintas, e sai com código 2 em alerta: dia com mais de 3x a média
dos 7 dias anteriores, ou mais de 500 linhas/dia sem histórico. Limiares
ajustáveis com `--multiplicador` e `--limite`; `--dia AAAA-MM-DD` confere um
dia específico. Para plugar na rotina diária da frota: exportar, rodar o
script e tratar saída 2 como aviso ao Sérgio no resumo do dia.

Frases que mais valem revisão, com item barrado ou sem entendimento:

```sql
select mensagem, count(*) as vezes, max(criado_em) as ultima
from mavi_conversas
where intencao = 'indefinido' or jsonb_array_length(desfecho -> 'barrados') > 0
group by mensagem
order by vezes desc;
```

`interpretacao` é o que a Mavi entendeu, não a resposta certa: ela precisa ser
corrigida por uma pessoa antes de virar gabarito. A chave do site é pública, então
também pode haver linha falsa.

Apagar as mensagens de uma sessão, a pedido da pessoa:

```sql
delete from mavi_conversas where sessao_id = '<uuid>';
```
