# Mercavel

**No ar: [mercavel.com.br](https://mercavel.com.br)** — comparador de preços de supermercados, combustível e farmácia em Cascavel/PR, com coleta diária automatizada.

**Mavi** é a assistente de IA do Mercavel: a pessoa monta a lista de compras conversando, e ela compara os preços entre os mercados. A qualidade dela é medida com o método de *Evals for AI Engineers* (Shankar & Husain): golden set de frases reais, juízes determinísticos e de LLM, e regressão a cada mudança. O Mercavel é meu laboratório de engenharia de IA aplicada: pipelines de dados, agentes e avaliação contínua rodando em produção.

---

Site pra comparar preços em Cascavel/PR: supermercados (Mercavel), combustível (Bombavel) e farmácia
(Medivel). A ideia é pesquisar um produto e ver quanto cada mercado cobra, olhar a média por categoria
e montar uma lista pra ver onde a compra fica mais barata.

Os preços são coletados automaticamente nos sites dos mercados. São preços de e-commerce e podem mudar
a qualquer momento. Nem todo produto tem preço em todo mercado: depende do que cada loja vende online,
e cada preço guarda a data da coleta e o link da oferta.

## Aviso

projeto de estudo, sem vínculo com nenhum dos mercados citados. os preços vêm de coleta automatizada
das APIs públicas de catálogo dos sites, rodam uma vez por dia, com pausa entre as requisições e um
`User-Agent` que identifica o projeto. podem estar errados ou desatualizados e não são recomendação
de compra. o Atacadão é atacarejo, então a comparação com supermercado não é 100% equivalente.

as marcas e logos são dos respectivos mercados, postos e farmácias. se algum mercado quiser que seus dados ou sua logo
saiam, é só abrir uma issue que eu retiro.

## Como rodar

precisa do Node 22 (a mesma versão do CI, fixada no `.nvmrc`: com nvm é só `nvm use`).

```
npm install
npm run dev
```

e abre o `http://localhost:3000`

pra gerar e servir a versão de produção:

```
npm run build
npm run start
```

o site no ar fica em https://mercavel.vercel.app (o endereço antigo `sergiomeyer23.github.io/Mercavel/`
redireciona pra lá).

## Scripts

```
npm run dev                                   servidor de desenvolvimento (Next.js)
npm run build                                 build de produção (gera as páginas estáticas)
npm run start                                 serve o build de produção
npm run typecheck                             confere os tipos (depois do build)
npm test                                      testes de unidade (vitest)
npm run test:e2e                              testes de ponta a ponta (Playwright, no build de produção)
npm run lint                                  eslint
npm run varrer -- --mercado muffato           varre o catálogo inteiro de um mercado (muffato, festval, atacadao, irani, riviera, puppo)
npm run montar                                junta o que foi varrido e gera a base do site (e atualiza o histórico)
npm run historico                             refaz o histórico dos últimos 30 dias a partir das coletas gravadas no git
npm run indice-busca                          gera o índice da busca leve (`public/dados/busca-indice.json`)
npm run avaliar                               mede o casamento de produtos (precisão/revocação)
npm run qualidade                             relatório da base publicada; sai com erro se houver alerta
```

## Testes

- `npm test`: testes de unidade com vitest (`src/**/*.test.ts` e `scripts/lib/*.test.mjs`), incluindo a
  integridade da base real.
- `npm run test:e2e`: testes de ponta a ponta com Playwright em `e2e/`. Eles fazem o build, sobem o
  `next start` e conferem no Chromium que a home abre sem baixar a base de preços e que a busca acha
  produto, que a página de produto mostra a tabela de preços e o histórico, que a cesta soma os itens,
  compara os mercados e sugere a divisão, e que rota inexistente mostra o 404. Na primeira vez, baixe o
  navegador com `npx playwright install chromium`.

como contribuir (rodar, coletar preços e mandar PR): veja o [CONTRIBUTING.md](CONTRIBUTING.md).

## Como a base é montada

o `scripts/varrer-catalogo.mjs` lê o catálogo público de cada mercado, categoria por categoria. a API
da VTEX não entrega mais de 2.450 resultados por consulta, então categoria grande é dividida nas
subcategorias. dá pra rodar em fatias (`--parte 2/4`) e retomar de onde parou (`--retomar`). o que sai fica
em `dados/catalogo/`, fora do git.

o `scripts/montar-base.mjs` junta tudo e casa o mesmo produto entre os mercados pelo código de barras
(EAN). o EAN é só a chave interna e não aparece no site, que mostra descrição, tamanho e preço. quem ficou
sem par passa por um segundo casamento por marca, tamanho e nome (`scripts/lib/casar-por-nome.mjs`),
porque o mesmo produto às vezes tem mais de um código. só entra na base o produto que tem estoque em 2 ou
mais mercados. o mesmo código às vezes é unidade num mercado e pacote em outro ("85g" e "8x85g"): a oferta
que não bate com a embalagem, ou com preço 4x maior ou menor, sai (`scripts/lib/qualidade.mjs`). a saída vai pra `src/data` em formato compacto, que o `src/data.ts` expande. a data da coleta fica uma
vez por mercado em `src/data/coletas.json`, pra base não mudar inteira todo dia. o mapa do id do
site para o EAN fica em `src/data/ean-produtos.json`, usado só pelo leitor de código de barras da tela de
envio e carregado quando precisa.

o histórico de preços fica em `src/data/historico/` (32 arquivos, separados por produto, pra página
do produto baixar só o pedaço dela). cada coleta do `montar` acrescenta o dia: só é gravado quando o preço
muda, e `null` quando o produto fica sem estoque no mercado. fica só a janela dos últimos 30 dias e só os
produtos que estão na base (`scripts/lib/historico.mjs`). o histórico inicial veio das coletas diárias
que já estavam nos commits do git (`npm run historico`).

### carregamento sob demanda

o site não baixa a base inteira de uma vez. mercados, categorias e datas de coleta são pequenos e vão
junto com o código; produtos e preços (uns 2,7 MB) ficam num arquivo à parte, baixado só quando a pessoa
abre uma página que precisa deles (`carregarDados()` em `src/data.ts`). a home não precisa: os números
gerais, as médias por categoria e os destaques são calculados no servidor durante o build
(`src/servidor.ts` com `src/resumo-home.ts`) e vão prontos no HTML. as páginas de produto também são
geradas no build (uma por produto, com título e descrição próprios pra busca), e as de categoria e
mercado idem.

de onde vem o preço em cada mercado:

- Muffato: o preço do próprio catálogo.
- Festval e Atacadão: preço e estoque dependem da loja, então vêm de uma simulação de carrinho com o CEP
  de Cascavel (no Atacadão, a retirada na loja de lá). o que não tem preço lá é descartado.
- Irani (loja Av. Brasil) e Riviera: lojas Mercafacil, lidas página a página por departamento (`lib/mercafacil.mjs`).
  a API delas não traz código de barras, então esses itens só casam com os outros mercados pelo segundo
  passe (marca + tamanho + nome). se o site do Irani bloquear a coleta, o varrer usa as ofertas do dia de
  superirani.com.br.
  essas lojas às vezes mandam o fabricante no campo marca ("Km Ind Quimica" no lugar de "Vida Macia"), então
  a marca do casamento é achada pelo nome, entre as marcas dos mercados com código de barras (`marcaPeloNome`).
- preço de clube: Irani (Clubi) e Riviera (Clube Riviera) publicam sem login, na mesma página que a coleta já lê.
  o do Muffato (ClubeFato) e o do Atacadão (Meu Atacadão) vêm do encarte oficial, lido à mão em
  `dados/encartes-clube.json`.
  o preço de clube fica em campos à parte e o preço normal continua sendo o principal da base: médias, histórico, cesta e SEO
  usam só o normal. fontes, regras e mercados pendentes em `docs/clubes.md`.
- Super Puppo: loja online superpuppogo.com.br (também Mercafacil), coletada como o Irani e o Riviera.
- Muffatão (loja Cancelli; é outra empresa, não confundir com o Muffato): páginas de produto da loja na
  Instabuy, sem código de barras (`lib/muffatao.mjs`). a leitura roda à parte, 1 pedido a cada 2 s: por dia os
  produtos que o site compara e 1/7 do resto, pra lista inteira passar em uma semana. fica em
  `dados/muffatao.json`, com a data de cada item (preço lido há mais de 3 dias não entra). na montagem ele só
  acrescenta: não muda preço, nome nem endereço do que já existe. se a loja recusar a leitura, ela para e não
  volta até alguém liberar.
- Nota Paraná (Menor Preço): não uso. não achei API oficial e o uso automatizado parece não ser permitido.

hortifruti e carnes a granel quase não entram, porque não têm código de barras.

## Automação

- `.github/workflows/ci.yml`: lint, testes e build em cada push e pull request
- `.github/workflows/ler-muffatao.yml`: todo dia, antes da coleta, lê o Muffatão e grava o arquivo dele.
  separado de propósito: se falhar, os outros mercados seguem. o resumo de cada leitura fica em
  `dados/muffatao-resumo.json`
- `.github/workflows/coletar-precos.yml`: todo dia varre cada mercado num job (o Atacadão em 4 fatias),
  monta a base e faz commit se mudou. se algum mercado vier vazio ou a base cair mais de 30%, o montar
  para com erro e nenhum preço de supermercado é gravado (`npm run montar -- --forcar` grava assim mesmo). também dá
  pra disparar na mão pela aba Actions.
  farmácia e combustível rodam no mesmo workflow, num job à parte com commit próprio, e podem publicar mesmo
  quando a montagem dos supermercados falha; na mão, a opção `coleta`
  escolhe `tudo`, `supermercados` ou `farmacia-combustivel`
- publicação: o site fica na Vercel (projeto `mercavel`, plano Hobby), ligada a este repositório. cada
  push na `main` vira deploy de produção, inclusive o commit diário da coleta, então os preços novos
  entram no ar sozinhos depois de cada coleta. push em outra branch vira um deploy de preview com
  endereço próprio. as páginas também se renovam a cada 24h (`revalidate`)
- `.github/workflows/deploy.yml`: deixa no GitHub Pages só uma página que redireciona
  `sergiomeyer23.github.io/Mercavel/<caminho>` pro mesmo caminho em `https://mercavel.vercel.app`. o
  próprio site também redireciona `/Mercavel/<caminho>` pra `/<caminho>` (`next.config.ts`)
- `/sitemap.xml` e `/robots.txt` saem de `src/app/sitemap.ts` e `src/app/robots.ts` (`src/seo.ts`), com as
  páginas principais, todas as categorias, todos os mercados e todos os produtos. o endereço é o domínio
  de produção da Vercel (outro endereço: variável `SITE_URL`)

## O que tem no site

- home como portal das três verticais (Mercavel, Bombavel e Medivel), com uma busca única e um número real em cada cartão
- `/supermercados`: supermercados de Cascavel, com busca, categorias, mercados e destaques
- `/bomba`: combustível da pesquisa da ANP; `/medivel`: remédios e farmácia (busca no servidor)
- `/busca`: busca única, com abas por vertical (`?v=mercavel|bombavel|medivel`)
- página de produto com tabela de preços por mercado (preço, tipo, origem do dado, data da coleta e diferença)
- histórico de preços na página do produto: gráfico com a evolução do preço em cada mercado nos últimos
  30 dias e tabela com o preço do começo do período, o atual, o menor, o maior e a variação
- página de categoria com média por mercado
- página de cada mercado com os produtos e preços dele
- `/clubes`: só os preços de clube de vantagens, separados por clube, com busca, categoria e ordenação
  (`src/clubes.ts`, regras em `docs/clubes.md`)
- `/lista`: lista livre no mercado (Gôndola × Caixa, também offline) e comparação da cesta entre mercados
  (`/cesta` redireciona pra `/lista?aba=comparar`). a cesta compara o total em cada mercado (diferença em
  R$ e %), mostra total parcial e os itens que faltam, gera um link pra compartilhar e sugere a divisão
  entre lojas (`src/cestaOtimizada.ts`)
- preço por kg/L e há quantos dias o preço foi coletado (acima de 7 dias aparece em destaque)
- busca com várias palavras, ordenação por preço e filtros guardados na URL
- `/dashboard`: Economia — as maiores diferenças de preço nos mercados, postos e farmácias
- `/precificacao`: calculadora de markup pro lojista (fica no navegador, até 5 cálculos salvos)
- `/contribuir`: a pessoa fotografa a etiqueta de preço no mercado e envia; triagem automática, revisão
  manual e pontos. em produção os envios vão pro Supabase; sem as env vars, a tela cai no `localStorage`.
  veja `docs/colaboracao.md`

hoje a coleta automática é de e-commerce (supermercado e farmácia) e da pesquisa da ANP (postos). o tipo
(online ou loja física) fica marcado em cada preço de supermercado porque um não vale pro outro, e os
envios das pessoas entram como loja física depois da revisão.

## Lista sem internet

Abra `/lista` com conexão e espere a confirmação de que os arquivos para abrir a lista offline
estão guardados no navegador. A confirmação aparece por alguns segundos. A comparação de preços
precisa de internet.

O build gera `/lista/sw.js` e mede o HTML, JS e CSS da lista em `.next/lista-offline.json`.
Com o modo offline habilitado, passar de 500 KB gzip faz o build falhar.
Para desligar o modo offline, gere um novo deploy com `MERCAVEL_LISTA_OFFLINE=0`.
O navegador aplica o desligamento quando volta a acessar a lista com internet, preservando
as listas no aparelho e o cache da busca.

## Como tá organizado

```
src/
  data/          jsons da base (mercados, categorias, produtos, preços, mapa de EAN e historico/)
  data.ts        lê os jsons (produtos e preços sob demanda) e expande o formato compacto
  compacto.ts    conversão do formato compacto (usada pelo site e pelo build)
  calculos.ts    contas que não dependem da base carregada (média, preços disponíveis)
  resumo-home.ts resumo da home de supermercado calculado no build
  historico.ts   leitura do histórico de preços e série diária do gráfico
  cestaOtimizada.ts  divisão da cesta entre mercados
  verticais.ts   identidade das três verticais (Mercavel, Bombavel, Medivel)
  gondola/       lista livre no mercado, Gôndola × Caixa e backup
  natal/         tema sazonal (some depois de 02/01/2027)
  servidor.ts    dados lidos só no servidor (resumo da home, menor preço, listas pras páginas estáticas)
  seo.ts         sitemap, robots e título/descrição das páginas de produto
  navegacao.tsx  links e parâmetros de rota em cima do next/navigation
  types.ts       tipagem das entidades
  utils.ts       formatação, busca de preços e montagem da URL de busca
  emoji.ts       ícone de comida de cada produto e categoria
  components/    layout, logo, card de produto, chip de filtro e botão de cesta
  context/       contexto da cesta (salva no localStorage)
  colaboracao/   regras de validação, pontos, leitura da nota fiscal e telas do envio de preço
  app/           rotas do Next.js (App Router), metadados, sitemap e robots
  telas/         o conteúdo de cada página
scripts/
  varrer-catalogo.mjs   coleta o catálogo de um mercado
  montar-base.mjs       gera a base do site
  historico-do-git.mjs  refaz o histórico a partir das coletas gravadas no git
  lib/                  config dos mercados, cliente VTEX, tamanho, categorias, casamento por nome, travas de qualidade e histórico
e2e/                    testes de ponta a ponta (Playwright)
docs/                   colaboração, verticais, clubes e qualidade dos dados
supabase/               esquema do banco dos envios (aplicado no projeto; ver docs/colaboracao.md)
```

## Stack

Next.js (App Router) + React + TypeScript, Tailwind pros estilos, publicado na Vercel. O catálogo
vive em jsons em `src/data`. O envio de preço de gôndola usa Supabase (tabela `envios`, bucket
`etiquetas`) quando `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` existem;
sem isso, a tela `/contribuir` grava no `localStorage`.

as cores da marca ficam no `tailwind.config.js`: `marca` é o verde dos botões (`#2FBF71`) e `tinta` o
azul-marinho do nome. a logo usa um mint mais claro (`#03E2A5` em `src/components/brand/brand-config.ts`).

## Logos dos mercados

cada mercado aparece com um escudo de iniciais na cor dele, que fica no campo `cor` do
`src/data/markets.json`. se o campo `logo` apontar pra um arquivo, o site mostra a imagem; se estiver
`null`, ou se a imagem não carregar, cai no escudo de iniciais.

as logos ficam em `public/logos/<slug>.png`, todas padronizadas do mesmo jeito: margem em volta
recortada, mesmo formato (PNG) e no máximo 128px de altura, que é 2x o maior tamanho usado na tela.

as logos são marca dos respectivos mercados, então o certo é usar com autorização deles.

## Ideias pra depois

- ler o preço da foto da etiqueta (OCR) pra conferir com o que a pessoa digitou
- painel de revisão dos envios dentro do app (hoje é no Table Editor do Supabase)
