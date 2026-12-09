// Lê, só no servidor (build), as bases de supermercado, combustível e farmácia para a home (o portal).
// Nada daqui vai pro navegador: a home só recebe os números já prontos.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import postosJson from './data/postos.json'
import estrela from './data/farmacia-precos-estrela.json'
import saoJoao from './data/farmacia-precos-sao-joao.json'
import precoPopular from './data/farmacia-precos-preco-popular.json'
import pagueMenos from './data/farmacia-precos-pague-menos.json'
import { resumoPrecos, ultimaAtualizacao as ultimaDaFarmacia, validarPrecosFarmacia } from './farmacia'
import { validarPostos } from './postos'
import { atualizadoEm, montarResumoPortal, radarDoPortal } from './resumo-portal'
import type { RadarPortal, ResumoPortal } from './resumo-portal'
import { coletasDoServidor, mercadosDoServidor, precosDoServidor, resumoHomeNoServidor } from './servidor'

// vídeo de fundo da home: public/video/cascavel-ambiente.* (ver docs/video-ambiente.md). Sem arquivo, a home usa só a imagem de fundo.
const GRUPOS_DE_VIDEO = [{ nome: 'cascavel-ambiente', legenda: 'Vídeo ambiente (Cascavel, PR)' }]
const FORMATOS = [
  { extensao: 'webm', type: 'video/webm' },
  { extensao: 'mp4', type: 'video/mp4' },
]

export interface VideoDoPortal {
  fontes: { src: string; type: string }[]
  legenda: string
}

function videoDoPortal(): VideoDoPortal | null {
  for (const grupo of GRUPOS_DE_VIDEO) {
    const fontes = FORMATOS.filter((f) => existsSync(join(process.cwd(), 'public/video', `${grupo.nome}.${f.extensao}`))).map((f) => ({
      src: `/video/${grupo.nome}.${f.extensao}`,
      type: f.type,
    }))
    if (fontes.length > 0) return { fontes, legenda: grupo.legenda }
  }
  return null
}

export interface DadosPortal {
  resumo: ResumoPortal
  radar: RadarPortal
  /** coleta mais recente (ISO), pra linha "Última atualização" */
  atualizadoEm: string | null
  /** vídeo de fundo (null = sem vídeo) */
  video: VideoDoPortal | null
}

export function dadosDoPortalNoServidor(): DadosPortal {
  const postos = validarPostos(postosJson)
  const precosFarmacia = validarPrecosFarmacia([...estrela, ...saoJoao, ...precoPopular, ...pagueMenos])
  const nomes = Object.fromEntries(mercadosDoServidor.map((m) => [m.id, m.shortName]))
  return {
    resumo: montarResumoPortal(resumoHomeNoServidor(), postos, resumoPrecos(precosFarmacia), nomes),
    radar: radarDoPortal(precosDoServidor, postos, precosFarmacia),
    atualizadoEm: atualizadoEm(coletasDoServidor, postos, ultimaDaFarmacia(precosFarmacia)),
    video: videoDoPortal(),
  }
}
