# Qualidade de dados: avaliação e observabilidade

O Mercavel é um produto de dado: o que ele vende é o casamento certo entre o mesmo
produto em mercados diferentes e o preço fresco. Duas ferramentas medem isso, em vez
de confiar no olho.

## `npm run avaliar` — a régua do matcher

Roda o casamento por nome (`scripts/lib/casar-por-nome.mjs`) contra um conjunto de
ouro rotulado à mão (`dados/avaliacao-pareamento.json`): pares que são o mesmo
produto com escrita diferente e pares parecidos que são produtos diferentes
(sem sal × com sal, lata × sachê, tipo 1 × tipo 2, fralda M × G...).

- **Precisão**: dos pares que casaram, quantos eram o mesmo produto. Casamento
  errado é o erro caro: mostra o preço de outro produto como se fosse o mesmo.
  O comando sai com erro se houver qualquer falso positivo.
- **Revocação**: dos pares que eram o mesmo produto, quantos casaram. Não casar
  deixa duplicado na base e esconde o menor preço. Piso de 90%.

Mudou regra do matcher? Rode `npm run avaliar` antes e depois. Achou um casamento
errado no site? Ele vira um par novo no conjunto de ouro, com o motivo — é assim
que o conjunto cresce e a regressão não volta. O mesmo conjunto roda no `npm test`
(`scripts/lib/avaliacao.test.mjs`), então o CI segura a régua.

## `npm run qualidade` — a foto da base publicada

Lê `src/data/` e imprime: produtos e preços com estoque, preços por mercado,
quantos mercados cada produto tem, idade da coleta de cada mercado, campos
faltando (marca, foto, categoria), descrições com entidade HTML crua, duplicados
exatos que escaparam da fusão e os spreads suspeitos (maior preço ≥ 2× o menor —
sinal de casamento errado ou pacote × unidade).

Sai com erro quando há alerta: coleta de algum mercado com mais de 36h (a coleta
é diária; passou disso, o site está servindo preço velho) ou duplicado exato na
base. `--json` devolve o relatório inteiro pra script ou CI.

## De onde veio

Princípios de _AI Engineering_ (Chip Huyen) aplicados a um sistema sem modelo:
avaliação própria antes de adaptar (cap. 3–4), curadoria do dado com qualidade e
cobertura antes de quantidade (cap. 8) e observabilidade desenhada pros modos de
falha do sistema (cap. 10). O que o livro chamaria de "AI as a judge" pros pares
duvidosos fica pra depois: primeiro a régua, depois o juiz.

## Publicação atômica com manifesto

A base do site é dado derivado do catálogo coletado. O `montar` publica cada
arquivo com gravação atômica (temporário + rename) e grava
`dados/manifesto-base.json` por último, com o hash de cada arquivo — o
manifesto é o marcador de commit da publicação. O `npm run qualidade` confere
o manifesto contra os arquivos atuais e alerta se algo divergir (publicação
interrompida ou edição manual). O workflow de coleta commita o manifesto junto
com os arquivos e roda `node scripts/conferir-manifesto.mjs` antes do push. Publicar o mesmo conteúdo de novo gera o
mesmo manifesto: a derivação é idempotente e pode rodar quantas vezes precisar.
