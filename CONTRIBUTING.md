# Como contribuir com o Mercavel

Obrigado pelo interesse! O Mercavel é um projeto de estudo: um comparador de preços de supermercados
de Cascavel/PR, sem vínculo com nenhum mercado. Este guia explica como rodar o projeto, como coletar
preços e como mandar uma mudança.

## Rodando o projeto

Use o Node 22, a mesma versão do CI. Com o [nvm](https://github.com/nvm-sh/nvm) basta `nvm use`
(a versão está no `.nvmrc`).

```
npm ci
npm run dev
```

O site abre em `http://localhost:3000`.

Antes de abrir um pull request, rode as mesmas verificações do CI:

```
npm run lint      # eslint
npm test          # testes de unidade (vitest)
npm run build     # build de produção do Next (confere os tipos)
npm run typecheck # tsc, depois do build
```

E os testes de ponta a ponta (Playwright), que sobem o build de produção e abrem o site no Chromium:

```
npx playwright install chromium   # só na primeira vez
npm run test:e2e
```

## Coletando preços

A coleta roda sozinha todo dia pelo GitHub Actions (`.github/workflows/coletar-precos.yml`). Para rodar
na sua máquina:

```
npm run varrer -- --mercado muffato   # ou festval, atacadao, irani, riviera, puppo
npm run montar                        # junta o que foi varrido e gera src/data
```

- O `varrer` grava o catálogo em `dados/catalogo/`, que fica fora do git. Dá para dividir em fatias
  (`--parte 2/4`) e retomar de onde parou (`--retomar`).
- O `montar` casa os produtos entre os mercados e grava a base em `src/data/`: `products.json`,
  `prices.json`, `coletas.json`, `ean-produtos.json` e o histórico em `historico/*.json`. Se algum mercado
  vier vazio ou a base encolher demais, ele para sem gravar nada (`npm run montar -- --forcar` grava assim
  mesmo).
- `npm run historico` refaz o histórico dos últimos 30 dias a partir das coletas já gravadas no git.
- O Muffatão (Instabuy, outra empresa) não entra no `varrer` comum: a leitura é o workflow
  `ler-muffatao.yml` / `scripts/lib/muffatao.mjs`.
- Qualidade do casamento e da base publicada: `npm run avaliar` e `npm run qualidade`
  (regras em [docs/qualidade-dados.md](docs/qualidade-dados.md)).

Regras da coleta:

- Só APIs públicas de catálogo, com pausa entre as requisições e um `User-Agent` que identifica o projeto.
- Respeite o `robots.txt` de cada site. Mercado que bloqueia a coleta fica fora da base.
- Não invente nem edite preços à mão: tudo em `src/data` sai do `montar`.
- Não mude o formato compacto dos JSONs de `src/data` sem atualizar `src/compacto.ts` e os testes.

## Mandando uma mudança

1. Abra uma issue antes, para mudanças grandes, usando o modelo de bug ou de sugestão.
2. Crie um branch a partir da `main` (ex.: `fix/busca-acentos`, `feat/filtro-marca`).
3. Toda lógica nova vem com teste: de unidade ao lado do arquivo (`*.test.ts` ou `scripts/lib/*.test.mjs`)
   e, se mexer num fluxo da tela, em `e2e/*.e2e.ts`.
4. Mantenha a identidade visual: as cores da marca estão no `tailwind.config.js` (`marca` e `tinta`).
5. Atualize o `README.md` quando mudar uma funcionalidade ou um script.
6. Abra o pull request preenchendo o modelo e confira se o CI passou.

Commits curtos, em português, no imperativo (ex.: `corrige a soma da cesta com item sem preço`).

## Mercados e logos

Se você representa um mercado citado e quer que os dados ou a logo saiam do site, abra uma issue que
eles são retirados.
