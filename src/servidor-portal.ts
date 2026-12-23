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
import { coletasDoServidor, mercadosDoServidor, precosDoServidor, produtoNoServidor, resumoHomeNoServidor } from './servidor'
import { agruparPorProduto } from './calculos'
import { montarCeia } from './natal/ceia'
import type { Ceia } from './natal/ceia'
import { acharImagens } from './natal/imagens'
import type { ImagensProntas } from './natal/imagens'
import { MODELO_NO_AR, PREVIA_LIGADA } from './natal/tema'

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
  /** itens da ceia (só quando o tema de Natal usa; ver src/natal/tema.ts) */
  ceia: Ceia | null
  /** imagens do tema de Natal que já estão em public/natal (só quando o tema está ligado) */
  imagensDeNatal: ImagensProntas
}

export function dadosDoPortalNoServidor(): DadosPortal {
  const postos = validarPostos(postosJson)
  const precosFarmacia = validarPrecosFarmacia([...estrela, ...saoJoao, ...precoPopular, ...pagueMenos])
  const nomes = Object.fromEntries(mercadosDoServidor.map((m) => [m.id, m.shortName]))
  const usaCeia = PREVIA_LIGADA || MODELO_NO_AR === 'ceia'
  const porProduto = usaCeia ? agruparPorProduto(precosDoServidor) : null
  return {
    resumo: montarResumoPortal(resumoHomeNoServidor(), postos, resumoPrecos(precosFarmacia), nomes),
    radar: radarDoPortal(precosDoServidor, postos, precosFarmacia),
    atualizadoEm: atualizadoEm(coletasDoServidor, postos, ultimaDaFarmacia(precosFarmacia)),
    video: videoDoPortal(),
    ceia: porProduto ? montarCeia(produtoNoServidor, (id) => porProduto.get(id), nomes) : null,
    imagensDeNatal:
      PREVIA_LIGADA || MODELO_NO_AR ? acharImagens((c) => existsSync(join(process.cwd(), 'public', c))) : {},
  }
}
