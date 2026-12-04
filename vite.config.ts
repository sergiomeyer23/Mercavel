import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { expandirPrecos, expandirProdutos } from './src/compacto'
import { montarResumoHome } from './src/resumo-home'
import { gerarRobots, gerarSitemap, rotasPrincipais, SITE_PADRAO } from './src/seo'

const DADOS = fileURLToPath(new URL('./src/data', import.meta.url))
const lerJson = (nome: string) => JSON.parse(readFileSync(join(DADOS, nome), 'utf8'))

// a home mostra só números gerais, médias e 8 destaques: o build calcula esse resumo a partir da base
// e entrega como módulo pequeno, assim a home não precisa baixar a base inteira
function resumoDaHome(): Plugin {
  const ID = 'virtual:resumo-home'
  const RESOLVIDO = '\0' + ID
  return {
    name: 'mercavel-resumo-home',
    resolveId(id) {
      return id === ID ? RESOLVIDO : undefined
    },
    load(id) {
      if (id !== RESOLVIDO) return
      for (const nome of ['categories.json', 'products.json', 'prices.json', 'coletas.json']) {
        this.addWatchFile(join(DADOS, nome))
      }
      const resumo = montarResumoHome(
        lerJson('categories.json'),
        expandirProdutos(lerJson('products.json')),
        expandirPrecos(lerJson('prices.json'), lerJson('coletas.json')),
      )
      return `export default ${JSON.stringify(resumo)}`
    },
  }
}

// sitemap.xml e robots.txt em dist/, e uma cópia do index.html em cada página principal
// (o GitHub Pages responde 404 nas rotas do React; com a pasta, responde 200 e o buscador indexa)
function seo(): Plugin {
  let saida = 'dist'
  let rotas: string[] = []
  return {
    name: 'mercavel-seo',
    apply: 'build',
    configResolved(config) {
      saida = resolve(config.root, config.build.outDir)
    },
    generateBundle() {
      const site = process.env.SITE_URL ?? SITE_PADRAO
      rotas = rotasPrincipais(lerJson('categories.json'), lerJson('markets.json'))
      const ultimaColeta = (Object.values(lerJson('coletas.json')) as string[]).sort().at(-1)
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: gerarSitemap(site, rotas, ultimaColeta) })
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: gerarRobots(site) })
    },
    writeBundle() {
      const html = readFileSync(join(saida, 'index.html'), 'utf8')
      for (const rota of rotas) {
        if (!rota) continue
        const pasta = join(saida, decodeURIComponent(rota))
        mkdirSync(pasta, { recursive: true })
        writeFileSync(join(pasta, 'index.html'), html)
      }
    },
  }
}

// BASE_URL muda só no deploy (GitHub Pages serve o site em /Mercavel/)
export default defineConfig({
  base: process.env.BASE_URL ?? '/',
  plugins: [react(), resumoDaHome(), seo()],
  build: {
    // a base de preços muda todo dia e o código não: em arquivos separados, o navegador só baixa de novo o que mudou.
    // produtos e preços são importados sob demanda (src/data.ts), então o chunk "dados" fica fora do carregamento inicial
    // o "dados" passa de 2,5 MB, mas só é baixado quando a página precisa (não entra no carregamento inicial)
    chunkSizeWarningLimit: 3000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/[\\/]src[\\/]data[\\/](products|prices)\.json$/.test(id)) return 'dados'
          const parte = /[\\/]src[\\/]data[\\/]historico[\\/](\d+)\.json$/.exec(id)
          if (parte) return `historico-${parte[1]}`
          if (id.includes('node_modules')) return 'vendor'
        },
      },
    },
  },
  server: {
    // pra abrir no celular pela rede local
    host: true,
  },
})
