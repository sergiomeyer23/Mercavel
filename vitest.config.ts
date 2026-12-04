import { defineConfig } from 'vitest/config'

// testes de unidade (os e2e ficam em e2e/ e rodam com o Playwright)
export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.mjs'],
    exclude: ['node_modules', '.next', 'e2e'],
  },
})
