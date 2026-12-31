# Mercavel

Comparador de preços de supermercados de Cascavel/PR. Next.js 16, React 19, TypeScript, Tailwind, Supabase. Testes com Vitest e Playwright; lint com ESLint; formatação com Prettier.

## Comandos

- Rodar local: `npm run dev`
- Testar: `npm test`
- Lint: `npm run lint`
- Formatar: `npm run format` (checar sem escrever: `npm run format:check`)
- Build: `npm run build`
- Tipos: `npm run typecheck`

## Regras permanentes

- Nada de push direto na `main` fora da coleta automática de preços.
- Preço exibido sempre com mercado, fonte e data de coleta. Preço velho aparece com a data velha, sem disfarce.
- Muffatão fora da coleta automática sem autorização explícita do Sérgio.
- Teste antes de dizer pronto: rode lint, testes, build e typecheck e confira o estado real. Relatório não é prova.
- Diff pequeno e escopo fechado: uma tarefa por vez, critério de pronto escrito antes de codar.
- Nunca enfraqueça, pule ou apague teste pra passar. Quebrou, conserte o código ou declare a lacuna.
- Nunca commite `.env`, chave ou dado pessoal.

## Regras de código

- Arquivo abaixo de 300 linhas (teto 500); função faz uma coisa.
- Nome único e grepável; nada de `data`/`process`/`handler` genérico.
- Tipo explícito em toda assinatura pública.
- Sem duplicação: regra repetida vira função ou módulo único.
- Dependência injetada; constante e config numa fonte só.
- Early return antes de aninhamento; erro sempre com contexto (recebeu X, esperava Y).
- Comentário registra o porquê, nunca repete o código.
- Prettier decide o estilo; não discuta formatação.
