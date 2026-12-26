import { pathToFileURL } from 'node:url'
import { gerarListaOffline } from './gerar-lista-offline.mjs'

const caminho = process.env.NEXT_ADAPTER_PATH
const plataforma = caminho ? (await import(pathToFileURL(caminho).href)).default : undefined

const adapterListaOffline = {
  name: 'Mercavel',
  modifyConfig: plataforma?.modifyConfig?.bind(plataforma),
  async onBuildComplete(contexto) {
    // A Vercel move o HTML e os recursos ao montar a sua saída de deploy.
    const filePath = await gerarListaOffline(contexto)
    if (!plataforma?.onBuildComplete) return
    contexto.outputs.staticFiles.push({
      type: 'STATIC_FILE',
      id: 'public/lista/sw.js',
      pathname: '/lista/sw.js',
      filePath,
    })
    await plataforma.onBuildComplete(contexto)
  },
}

export default adapterListaOffline
