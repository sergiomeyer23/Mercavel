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
2. Rodar a seção 9 de `supabase/schema.sql` no SQL Editor e as consultas de
   verificação do fim dela.
3. Conferir na Vercel `NEXT_PUBLIC_SUPABASE_URL` e
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Sem elas a Mavi conversa normalmente e
   nada é gravado. Mudou variável, precisa de deploy novo.
4. Mandar uma mensagem no site e ver se a linha apareceu no Table Editor.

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

## O que não é gravado

- Clique em opção, edição direta na lista e recálculo: só mensagem de texto.
- Nada enquanto `MAVI_ATIVA=0`.
- Rajada: mesma sessão e mesma mensagem (sem contar espaços extras) em menos de
  10 segundos viram uma linha só; fora da janela, grava normal. Mensagens sem
  `sessao_id` contam como uma sessão só. É o melhor esforço por instância da
  Vercel: instância nova não conhece o que a anterior viu. A regra está em
  `dedupe-registro.ts`.
- IP, navegador, nome ou e-mail. A pessoa ainda pode digitar um dado pessoal na
  mensagem, e o texto é guardado como veio: revise antes de usar no treino.

## Se a gravação falhar

A resposta já saiu. O erro aparece no log da Vercel como
`[mavi] conversa não registrada: ...`, sem o texto da conversa. A gravação roda
no `after()` do Next, com limite de 2 segundos, e não tenta de novo.

## Exportar para o dataset

No SQL Editor, rode a consulta e use **Export → CSV**. O Table Editor também
exporta a tabela inteira.

```sql
select criado_em, mensagem, intencao, interpretacao, desfecho, versao_motor
from mavi_conversas
order by criado_em;
```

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
