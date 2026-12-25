// Lê, só no servidor (build), as bases de supermercado, combustível e farmácia para a home (o portal).
// Nada daqui vai pro navegador: a home só recebe os números já prontos.
import postosJson from './data/postos.json'
import estrela from './data/farmacia-precos-estrela.json'
import saoJoao from './data/farmacia-precos-sao-joao.json'
import precoPopular from './data/farmacia-precos-preco-popular.json'
import pagueMenos from './data/farmacia-precos-pague-menos.json'
import { resumoPrecos, ultimaAtualizacao as ultimaDaFarmacia, validarPrecosFarmacia } from './farmacia'
import { validarPostos } from './postos'
import { atualizadoEm, maioresDiferencasDoPortal, montarResumoPortal, radarDoPortal } from './resumo-portal'
import type { DiferencaPortal, RadarPortal, ResumoPortal } from './resumo-portal'
import { coletasDoServidor, mercadosDoServidor, precosDoServidor, produtosDoServidor, resumoHomeNoServidor } from './servidor'
import type { Ceia } from './natal/ceia'
import type { ImagensProntas } from './natal/imagens'

export interface VideoDoPortal {
  fontes: { src: string; type: string }[]
  legenda: string
}

export interface DadosPortal {
  resumo: ResumoPortal
  radar: RadarPortal
  /** maiores diferenças de preço entre mercados na última coleta (para a seção "Onde a diferença está grande") */
  diferencas: DiferencaPortal[]
  /** coleta mais recente (ISO), pra linha "Última atualização" */
  atualizadoEm: string | null
  /** vídeo de fundo (mantido no tipo por compatibilidade; a home não usa vídeo na primeira tela) */
  video: VideoDoPortal | null
  /** itens da ceia (desativado fora da ação sazonal) */
  ceia: Ceia | null
  /** imagens do tema de Natal (desativado fora da ação sazonal) */
  imagensDeNatal: ImagensProntas
}

export function dadosDoPortalNoServidor(): DadosPortal {
  const postos = validarPostos(postosJson)
  const precosFarmacia = validarPrecosFarmacia([...estrela, ...saoJoao, ...precoPopular, ...pagueMenos])
  const nomes = Object.fromEntries(mercadosDoServidor.map((m) => [m.id, m.shortName]))
  return {
    resumo: montarResumoPortal(resumoHomeNoServidor(), postos, resumoPrecos(precosFarmacia), nomes),
    radar: radarDoPortal(precosDoServidor, postos, precosFarmacia),
    diferencas: maioresDiferencasDoPortal(produtosDoServidor, precosDoServidor, nomes, 5),
    atualizadoEm: atualizadoEm(coletasDoServidor, postos, ultimaDaFarmacia(precosFarmacia)),
    video: null,
    ceia: null,
    imagensDeNatal: {},
  }
}
