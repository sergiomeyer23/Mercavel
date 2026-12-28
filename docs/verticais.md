# Verticais: Mercavel, Bombavel e Medivel

O site tem três abas, cada uma na sua identidade, no mesmo `Layout` (o nav vive
em `src/components/Layout.tsx` e alimenta desktop e mobile). Os tokens estão em
`src/verticais.ts` e as escalas de cor no `tailwind.config.js`.

## Paletas

| Vertical | Rota | Cores | Hex de destaque |
| --- | --- | --- | --- |
| Mercavel | `/supermercados` | navy + verde (não muda) | `#0B1B2A` + `#2FBF71` (`tinta`/`marca`) |
| Bombavel | `/bomba` | verde e amarelo da Petrobras + azul e amarelo do Ipiranga | `#009444` + `#FFCC00` + `#0057B8` (`bomba`) |
| Medivel | `/medivel` | tons de vermelho | `#DC2626` (`farma`) |

Bombavel não usa laranja nem âmbar em lugar nenhum — decisão do Gabriel
(07/12/2026). As classes de cor são sempre strings literais nos arquivos de
`src`: o Tailwind só gera a classe quando ela aparece escrita por extenso.
Nunca monte classe de cor concatenando pedaços.

## Bombavel — dados da ANP

Fonte: `src/data/postos.json`, carregado sob demanda em `src/data.ts`
(`carregarPostos`, no mesmo padrão de `carregarDados`). O JSON tem um item por
linha do CSV da ANP: o mesmo posto aparece várias vezes, com combustíveis
diferentes e datas de coleta diferentes.

Regra do preço vigente (`src/postos.ts`):

1. pra cada posto+combustível, fica só a coleta mais recente (`precosAtuais`);
2. só depois se tira o menor preço entre os postos (`menorPrecoPorCombustivel`).

O menor preço bruto do arquivo nunca é usado direto — pode ser de uma coleta
antiga. Cobertura esperada: 35 postos em Cascavel, 195 preços; GNV zero
(nenhuma linha de GNV pra Cascavel no CSV).

Unidades: gasolina, etanol e diesel são por litro; **GLP é por botijão de
13 kg** (o preço, R$ 100–125, é o do botijão, não do litro) e GNV é por m³.
A página mostra a unidade junto com o preço (`unidadeDoCombustivel`).

Com o JSON vazio (`[]`), a página mostra estado vazio honesto — nenhum valor
é estimado.

## Medivel — raspagem + envio colaborativo

A aba nasce com duas fontes de preço, e nenhuma inventa dado:

1. **Preços raspados** (4 arquivos em `src/data/`, um por farmácia:
   `farmacia-precos-estrela.json`, `-sao-joao.json`, `-preco-popular.json` e
   `-pague-menos.json`): `{"ean", "nome", "marca", "farmacia", "preco",
   "dataColeta"}`. Só aparece o que está nos JSONs; farmácia sem cobertura
   não é listada e nenhum nome é fixo no código — a lista que a página mostra
   deriva só dos JSONs (`farmaciasComPrecos`).
   Cobertura real da coleta de 07/12/2026: **74.070 preços** em 4 farmácias —
   São João (VTEX) 21.730, Estrela 9.495, Preço Popular (VTEX) 16.196, Pague
   Menos (VTEX) 26.649. CEP validado: a simulação de carrinho no CEP
   85810-000 devolveu preço idêntico ao do catálogo nas 3 VTEX; a Estrela é
   só de Cascavel. Sem cobertura confiável: Nissei (o endpoint ignora a
   filial), Drogasil e Panvel (WAF 403). Farmácia Forte não tem loja em
   Cascavel e Mini Preço não tem catálogo: nenhuma das duas aparece em nada.

   **Tamanho — a página não baixa a base inteira.** A base tem 74.070
   registros, então a busca roda no servidor, na rota
   `GET /api/medivel-precos` (`src/app/api/medivel-precos/route.ts`): os 4
   JSONs são importados no servidor, validados uma vez e guardados em
   memória, e a página só recebe uma página de 20 itens (no máximo 50) por
   vez, com `q`, `farmacia` e `page` na query. A ordenação é fixa (nome,
   farmácia, preço) pra paginação não embaralhar. Os JSONs não entram no
   bundle do cliente. A base é dividida em 4 arquivos minificados (~11,8 MB
   no total; o maior, Pague Menos, ~4,4 MB) porque o arquivo único de 15,5 MB
   não sobe pela API do GitHub (HTTP 413) — e o arquivo único foi removido do
   repo. O script `scripts/montar-farmacia-precos.mjs` já gera os 4 arquivos
   divididos a cada coleta, e a rota lê os 4 (a lista espelha os slugs do
   script); farmácia nova = arquivo novo nos dois lugares.

   **Atualização automática.** O job `farmacia-combustivel` de
   `.github/workflows/coletar-precos.yml` roda todo dia, no mesmo agendamento
   dos supermercados e em paralelo com eles: combustível (ANP), São João,
   Preço Popular, Pague Menos e Estrela. Na mão, pela aba Actions, a opção
   `coleta` escolhe entre `tudo` (padrão), `supermercados` e
   `farmacia-combustivel`. Se uma farmácia vier com menos de 80% dos preços
   publicados, a base anterior é mantida e o job acusa erro (menos a Estrela,
   que só gera aviso).

   A Estrela entra de forma tolerante a falha. O site recusa (403) quem se
   identifica como robô. O teste local de 28/12/2026 (1 página do catálogo)
   passou sem 403, mas o script lê a home com User-Agent de navegador, então
   isso não quer dizer que o site aceite robôs. No IP do GitHub Actions o
   comportamento ainda não foi observado: se vier 403, se passar de 20 minutos
   ou se a coleta vier incompleta, fica o preço anterior e sai só um aviso, sem
   falhar o job.

   **Anomalias registradas, não corrigidas:** Pague Menos tem ~266 itens fora
   do teto VTEX de 2.450 por consulta; São João tem 59 itens acima de
   R$ 10.000 (medicamentos especiais legítimos) e 27 abaixo de R$ 1,00. O
   validador (`validarPrecosFarmacia`) não impõe teto de preço justamente pra
   não sumir com esses itens em silêncio — eles aparecem como vieram na
   coleta.
2. **Envio colaborativo** (formulário na própria página): o usuário fotografa
   a etiqueta do remédio e envia, reaproveitando a infra do `/contribuir`
   (mesmo bucket `etiquetas`, mesma tabela `envios`, mesma triagem em
   `src/colaboracao/regras.ts` + triggers em `supabase/schema.sql`).

### Como o envio da Medivel cabe no banco sem mudar o SQL

O trigger `validar_envio` não exige que o produto ou o mercado existam na base
de supermercados: ele só exige que `produto_id` e `mercado_id` casem com
`^[a-z0-9][a-z0-9-]{0,99}$`. A triagem do app (`avaliarEnvio`) faz a mesma
checagem de formato. Então o formulário manda texto livre convertido por
`slugParaIdFarmacia` (`src/farmacia.ts`):

- remédio "Dipirona 500mg 20cp" → produto `farma-dipirona-500mg-20cp`;
- farmácia "São João" → mercado `farma-sao-joao`.

O prefixo `farma-` separa os envios de farmácia dos de mercado na mesma tabela
e mantém os pontos de cada vertical separados (contam por
produto+mercado). Como não há base de preços de farmácia, `precoDeReferencia`
vai `null`: a triagem pula a comparação de faixa (no app e no trigger) e o
preço vale depois da revisão manual, como no Mercavel. O formulário não
tem o campo de nota fiscal (v1 enxuta: remédio, farmácia, preço, foto, aceite).
A câmera (`CameraPreco`) é a mesma do `/contribuir` e mantém os botões verdes
— é um componente compartilhado, não foi duplicado pra trocar a cor.

## Nome da aba: Medivel (antes Farmavel)

Já existe uma "Farmácia Farmavel" em Cascavel (R. Gen. Osório 3633, só
Instagram, sem site). Por isso o Gabriel decidiu em 07/12/2026 renomear a
aba para "Medivel" — não há farmácia ou empresa "Medivel" em Cascavel
(existe uma clínica "Medvel", grafia diferente, outro ramo).

## SEO

`/bomba` e `/medivel` estão em `PAGINAS_FIXAS` (`src/seo.ts`) e entram no
sitemap com as demais páginas fixas.

## Home como portal e busca única

A home (`/`) é o portal das três verticais: título geral, uma busca única, o aviso de novidades e um
cartão por vertical com um número real (`src/resumo-portal.ts`, calculado no build por
`src/servidor-portal.ts`, então a home continua sem baixar base nenhuma). O conteúdo de supermercado
que era da home (categorias, destaques, mercados, médias) mudou para `/supermercados`.

A rota é `/supermercados` e não `/mercavel` de propósito: o `next.config.ts` redireciona `/Mercavel/...`
(URLs antigas do GitHub Pages) e o Next ignora maiúsculas nos redirecionamentos, então `/mercavel`
voltaria para a home.

`/busca?q=termo` procura nas três ao mesmo tempo. As abas (`tudo`, `supermercados`, `combustíveis`,
`remédios`) ficam em `?v=`. Combustível casa pelo nome do combustível (com apelidos: álcool = etanol,
botijão = GLP), nome do posto, bandeira ou bairro (`src/busca-unificada.ts`); remédio vem da API
`/api/medivel-precos`, só a página que cabe na tela. O Medivel aceita `?q=` para abrir já filtrado.

## Localização da farmácia no mapa (Medivel)

Cada preço de farmácia, no Medivel e na busca única, tem os botões Google Maps e Waze, os mesmos do
Bombavel (`src/components/LinksDoPosto.tsx`, com `cor="farma"`). A base de farmácia só traz o nome da
rede (os preços vêm dos sites, sem endereço de loja), então o link procura a rede em Cascavel
(`lojaDaFarmacia`, em `src/farmacia.ts`) e o mapa mostra a loja mais próxima de quem clica. Não há
endereço nem coordenada guardados; quando algum coletor passar a trazer o endereço da loja, ele entra
no lugar do texto da rede.

## Categorias e telas gerais (Categorias, Mercados, Economia)

As três telas gerais mostram as três verticais, com abas Tudo / Supermercados / Combustíveis / Remédios. Os
números de combustível e de farmácia são calculados no build (`src/resumo-verticais.ts`, lido por
`src/servidor-verticais.ts`) e chegam à página já prontos: o navegador nunca baixa a base de farmácia.

Os sites das farmácias não mandam categoria comparável e a coleta não a guarda, então
`src/categorias-farmacia.ts` classifica cada produto pelo nome e pela marca, com regras escritas por
extenso (12 categorias; a ordem das regras importa, vale a primeira que bate). É automático e erra em
alguns casos: em 07/12/2026 cerca de 12% dos produtos caíam em "Outros". Para melhorar, acrescente a
palavra na regra certa e um caso em `src/categorias-farmacia.test.ts`. A busca do Medivel aceita
`?categoria=<id>` (tela e rota `/api/medivel-precos`).

## Logos das marcas (postos e farmácias)

As logos de `public/logos/postos/` e `public/logos/farmacias/` aparecem ao lado do nome do posto (pela
bandeira da ANP) e da farmácia (pela rede). O mapeamento está em `src/marcas.ts`; marca sem logo
simplesmente não mostra imagem, o nome sempre aparece em texto. O teste `src/marcas.test.ts` falha se uma
bandeira nova da ANP ou uma rede nova de farmácia aparecer na base sem logo (ou sem estar na lista de exceções).

Todas vêm dos sites oficiais das próprias marcas (baixadas em 07/12/2026, conferindo o tipo do arquivo), convertidas
para PNG com 112 px de altura. As marcas e logos são dos respectivos donos; quem quiser que a sua saia, é só abrir
uma issue.

| Marca | Origem |
| --- | --- |
| Ipiranga | imagem de compartilhamento do site ipiranga.com.br (retângulo amarelo com a logo) |
| Raízen | `logo-contrast.svg` do site raizen.com.br |
| Vibra | `logo.png` do site vibraenergia.com.br |
| Ultragaz | `logo-ultragaz.png` do site ultragaz.com.br (a origem é pequena, fica um pouco macia) |
| Supergasbras | `supergasbras-logo.svg` do CDN do site supergasbras.com.br |
| Liquigás | `logo-color.svg` do site liquigas.com.br |
| Copa Energia | `Logo-Copa-Escuro@3x.webp` do site copaenergia.com.br |
| Farmácias Estrela | `logo-farmacia-estrela.svg` do site farmaciaestrela.com.br |
| Pague Menos | logo SVG do cabeçalho de paguemenos.com.br |
| Farmácias São João | logo PNG do cabeçalho de saojoaofarmacias.com.br |
| Farmácia Preço Popular | logo SVG branca do cabeçalho de precopopular.com.br |

Raízen, Vibra e Preço Popular só têm logo branca nos sites; elas ficam sobre um retângulo arredondado na cor do
fundo onde aparecem no próprio site (Raízen `#6CBE4B`, Vibra `#004415`, Preço Popular `#00963C`), sem alterar a
logo.

Ficaram sem logo: **Branca** (posto sem bandeira, não há marca), **Estrada** e **Nexta** (não achei site oficial
com logo) e **Nacional Gás Butano** (o site nacionalgas.com.br tem certificado de segurança inválido; não
baixei nada de lá). Quando alguma dessas ganhar logo, é só pôr o arquivo na pasta e uma linha em `src/marcas.ts`.
