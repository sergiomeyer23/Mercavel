import { defineConfig, devices } from 'playwright/test'

// testes de ponta a ponta: sobem o build de produção do Next (next build + next start) e usam o
// Chromium do Playwright. Na primeira vez: npx playwright install chromium
const PORTA = 4173

export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORTA}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORTA}`,
    url: `http://localhost:${PORTA}`,
    reuseExistingServer: !process.env.CI,
    // o build gera ~4.100 páginas estáticas
    timeout: 600_000,
  },
})
