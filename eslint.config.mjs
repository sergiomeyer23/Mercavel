// ESLint 9 (flat config) no formato da documentação oficial do Next.js 16:
// https://nextjs.org/docs/app/api-reference/config/eslint
import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import globals from 'globals'

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // pastas de build, dependências e saídas de teste/dados (o que o projeto já ignorava)
  globalIgnores([
    '.next/**',
    'out/**',
    'dist/**',
    'build/**',
    'node_modules/**',
    'coverage/**',
    'dados/**',
    'test-results/**',
    'playwright-report/**',
    'next-env.d.ts',
  ]),
  {
    // scripts de coleta rodam no Node, não no navegador
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: globals.node, ecmaVersion: 2023 },
    rules: { 'no-unused-vars': ['warn', { caughtErrors: 'none' }] },
  },
])
