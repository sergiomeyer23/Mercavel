// Lê, só no servidor (build), as bases de supermercado, combustível e farmácia para a home (o portal).
// Nada daqui vai pro navegador: a home só recebe os números já prontos.
import postosJson from './data/postos.json'
import estrela from './data/farmacia-precos-estrela.json'
import saoJoao from './data/farmacia-precos-sao-joao.json'
import precoPopular from './data/farmacia-precos-preco-popular.json'
import pagueMenos from './data/farmacia-precos-pague-menos.json'
import { ordenacoesDaHome } from './diferencas-home'
import type { DiferencasDaHome } from './diferencas-home'
import { resumoPrecos, validarPrecosFarmacia } from './farmacia'
import type { ResumoDoMenu } from './links-do-site'
import { validarPostos } from './postos'
import {
  atualizadoEm,
  diferencasEntreMercados,
  maioresDiferencasDoPortal,
  montarResumoPortal,
  radarDoPortal,
} from './resumo-portal'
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
  /** maiores diferenças de preço entre mercados na última coleta (seção do desktop) */
  diferencas: DiferencaPortal[]
  /** as três ordenações da seção compacta do celular */
  diferencasDaHome: DiferencasDaHome
  /** coleta mais recente dos MERCADOS (ISO): é dela que saem os preços exibidos na home */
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
    diferencasDaHome: ordenacoesDaHome(diferencasEntreMercados(produtosDoServidor, precosDoServidor, nomes)),
    atualizadoEm: atualizadoEm(coletasDoServidor, [], null),
    video: null,
    ceia: null,
    imagensDeNatal: {},
  }
}

export function resumoDoMenu({ mercavel, bombavel, medivel }: ResumoPortal): ResumoDoMenu {
  return { produtos: mercavel.produtos, postos: bombavel.postos, precosDeFarmacia: medivel.precos }
}
