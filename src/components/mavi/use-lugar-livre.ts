'use client'

import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

const ROLAGEM_PARADA_MS = 150
/**
 * Até onde o avatar sai do canto antes de desistir. Subida e descida juntas cobrem uma linha de
 * diferença (~120px), que tem um vão só; mais que isso ele estacionaria no meio da tela.
 */
const SUBIDA_MAXIMA_PX = 112
/** O canto fica a 16px da borda (MaviWidget.tsx): descendo isto ainda sobram 4px. */
const DESCIDA_MAXIMA_PX = 12
const FOLGA_PX = 2
/** O navegador posiciona em passos de 1/64px; menos que isto é erro de conta, não sobreposição. */
const ERRO_DE_CONTA_PX = 0.05
const CONTROLES_E_IMAGENS = 'a, button, input, img, svg'

interface Faixa {
  topo: number
  base: number
}

/** Quanto a peça pode sair do lugar padrão e a folga que ela guarda dos vizinhos, em px. */
export interface LimitesDoLugar {
  subida: number
  descida: number
  folga: number
}

const LIMITES_DO_AVATAR: LimitesDoLugar = {
  subida: SUBIDA_MAXIMA_PX,
  descida: DESCIDA_MAXIMA_PX,
  folga: FOLGA_PX,
}

/** Topo mais perto de `topoPadrao`, para cima ou para baixo, em que nada encosta; null se não houver. */
export function acharTopoLivre(
  ocupadas: readonly Faixa[],
  topoPadrao: number,
  altura: number,
  { subida, descida, folga }: LimitesDoLugar = LIMITES_DO_AVATAR,
): number | null {
  const livre = (topo: number): boolean =>
    ocupadas.every(
      (f) => f.base + folga <= topo + ERRO_DE_CONTA_PX || f.topo - folga >= topo + altura - ERRO_DE_CONTA_PX,
    )
  // Sem arredondar: o vão entre duas linhas de diferença é justo (52px) e cai em fração de pixel.
  const encostados = ocupadas.flatMap((f) => [f.topo - folga - altura, f.base + folga])
  const candidatos = [topoPadrao, ...encostados]
    .filter((topo) => topo >= topoPadrao - subida && topo <= topoPadrao + descida)
    .sort((a, b) => Math.abs(a - topoPadrao) - Math.abs(b - topoPadrao))
  return candidatos.find(livre) ?? null
}

function temTextoProprio(el: Element): boolean {
  return Array.from(el.childNodes).some((no) => no.nodeType === Node.TEXT_NODE && !!no.textContent?.trim())
}

/** Peça sem nada dentro, só com fundo ou borda: a barra de proporção, por exemplo. */
function ehPecaPintada(el: Element): boolean {
  if (el.childElementCount > 0) return false
  const { backgroundColor, borderTopWidth } = getComputedStyle(el)
  return backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(borderTopWidth) > 0
}

/**
 * Textos, controles, imagens e peças pintadas entre `esquerda` e `direita`, pela caixa inteira do elemento: as
 * letras da pílula "-R$ 8,00" têm 15px e o fundo dela 24px. O cartão que só agrupa não conta, senão a
 * lista inteira seria ocupada. Texto só de leitor de tela também não.
 */
export function medirFaixasOcupadas(esquerda: number, direita: number, ignorar?: string): Faixa[] {
  const faixas: Faixa[] = []
  for (const el of document.querySelectorAll('#conteudo *, footer, footer *')) {
    const r = el.getBoundingClientRect()
    const naColuna = r.width > 0 && r.height > 0 && r.left < direita && r.right > esquerda
    if (!naColuna || r.bottom <= 0 || r.top >= window.innerHeight) continue
    if (!el.matches(CONTROLES_E_IMAGENS) && !temTextoProprio(el) && !ehPecaPintada(el)) continue
    if (ignorar && el.closest(ignorar)) continue
    if (el.closest('.sr-only') || getComputedStyle(el).visibility !== 'visible') continue
    faixas.push({ topo: r.top, base: r.bottom })
  }
  return faixas
}

/**
 * Chama `medir` já, quando a página para de rolar e quando o conteúdo muda; `aoMover`, a cada passo de
 * rolagem ou mudança de tamanho. Devolve a função que desliga tudo.
 */
export function observarPaginaParada(medir: () => void, aoMover: () => void): () => void {
  let espera: ReturnType<typeof setTimeout> | undefined
  function esperarParar(): void {
    aoMover()
    clearTimeout(espera)
    espera = setTimeout(medir, ROLAGEM_PARADA_MS)
  }

  medir()
  void document.fonts.ready.then(medir)
  window.addEventListener('scroll', esperarParar, { passive: true })
  window.addEventListener('resize', esperarParar)
  // trocar a ordem, adicionar item ou a linha "Continuar lista" surgir move o conteúdo sem rolar
  const conteudo = document.getElementById('conteudo')
  const observador = new MutationObserver(medir)
  if (conteudo) observador.observe(conteudo, { childList: true, characterData: true, subtree: true })
  return () => {
    clearTimeout(espera)
    window.removeEventListener('scroll', esperarParar)
    window.removeEventListener('resize', esperarParar)
    observador.disconnect()
  }
}

export interface LugarLivre {
  visivel: boolean
  /** Quanto subir em relação ao canto, em px; negativo desce. */
  subida: number
}

const ESCONDIDO: LugarLivre = { visivel: false, subida: 0 }

/**
 * Despacho da home, H20: o avatar não cobre texto, preço, chip nem botão em nenhuma rolagem. Ele some
 * enquanto a página rola e, parada, encosta no vão livre mais próximo do canto; sem vão, não aparece.
 */
export function useLugarLivre(botaoRef: RefObject<HTMLElement | null>, ativo: boolean): LugarLivre {
  const [lugar, setLugar] = useState<LugarLivre>(ESCONDIDO)

  useEffect(() => {
    if (!ativo) return

    function medir(): void {
      const botao = botaoRef.current
      if (!botao) return
      // offset*, e não getBoundingClientRect: a posição no canto, sem a subida já aplicada
      const { offsetTop, offsetLeft, offsetWidth, offsetHeight } = botao
      const ocupadas = medirFaixasOcupadas(offsetLeft - FOLGA_PX, offsetLeft + offsetWidth + FOLGA_PX)
      const topo = acharTopoLivre(ocupadas, offsetTop, offsetHeight)
      setLugar(topo === null ? ESCONDIDO : { visivel: true, subida: offsetTop - topo })
    }
    return observarPaginaParada(medir, () =>
      setLugar((atual) => (atual.visivel ? { ...atual, visivel: false } : atual)),
    )
  }, [ativo, botaoRef])

  return lugar
}
