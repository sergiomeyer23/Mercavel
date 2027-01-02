'use client'

import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { registrarEvento } from '../../eventos'
import { itensPendentes } from '../../gondola/lista-atual'
import { obterEstadoCliente } from '../../gondola/store'
import { AvisoListaSalva } from './AvisoListaSalva'
import { EVENTO_ABRIR_MAVI } from './evento-widget'
import { JanelaMavi } from './JanelaMavi'
import { MaviFlutuante } from './MaviFlutuante'
import { widgetMaviVisivel } from './visibilidade-widget'

const ROTA_HOME = '/'
const ROTA_LISTA = '/lista'

interface PosicoesDoWidget {
  flutuante: string
  aviso: string
}

const POSICAO_PADRAO: PosicoesDoWidget = {
  flutuante: 'bottom-[calc(16px+env(safe-area-inset-bottom))] lg:bottom-6',
  aviso: 'bottom-[calc(96px+env(safe-area-inset-bottom))] lg:bottom-[104px]',
}
// Na lista o flutuante fica acima da barra de fechar compra. No celular ele não existe: a Mavi mora
// dentro do campo "Adicionar item ou falar com a Mavi".
const POSICAO_NA_LISTA: PosicoesDoWidget = {
  flutuante: 'max-md:hidden bottom-[calc(6rem+env(safe-area-inset-bottom))]',
  aviso: 'max-md:hidden bottom-[calc(11rem+env(safe-area-inset-bottom))]',
}

interface RetratoDaAbertura {
  rolagemY: number
  lista: string
}

function assinarLista(): string {
  const { listaAtivaId, itens } = obterEstadoCliente()
  return JSON.stringify([listaAtivaId, itensPendentes(itens).map((item) => [item.id, item.quantidade])])
}

export function MaviWidget() {
  const rota = usePathname()
  const visivel = widgetMaviVisivel(rota)
  const [aberto, setAberto] = useState(false)
  const [jaAbriu, setJaAbriu] = useState(false)
  const [avisoVisivel, setAvisoVisivel] = useState(false)
  const [rotaAnterior, setRotaAnterior] = useState(rota)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const aberturaRef = useRef<RetratoDaAbertura | null>(null)
  const gatilhoRef = useRef<HTMLElement | null>(null)
  const posicao = rota === ROTA_LISTA ? POSICAO_NA_LISTA : POSICAO_PADRAO

  // O layout raiz não desmonta: sem isto, o painel aberto cobriria a página nova (ex.: botão voltar).
  // Entrar ou sair de /mavi não fecha: lá o painel só se esconde e, na saída, volta como estava.
  if (rota !== rotaAnterior) {
    setRotaAnterior(rota)
    setAvisoVisivel(false)
    if (visivel && widgetMaviVisivel(rotaAnterior)) setAberto(false)
  }

  const abrir = useCallback((origem?: 'widget') => {
    // Quem abre pelo evento já registrou a própria origem; registrar aqui contaria a abertura em dobro.
    if (origem) registrarEvento('mavi_aberta', { origem })
    gatilhoRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    aberturaRef.current = { rolagemY: window.scrollY, lista: assinarLista() }
    setAvisoVisivel(false)
    setJaAbriu(true)
    setAberto(true)
  }, [])

  const fechar = useCallback(() => {
    const abertura = aberturaRef.current
    aberturaRef.current = null
    setAberto(false)
    // Com o flutuante escondido (lista no celular, ou home com o card à vista), o foco volta para quem
    // abriu o painel.
    const flutuante = botaoRef.current
    const flutuanteVisivel =
      flutuante !== null &&
      flutuante.getClientRects().length > 0 &&
      getComputedStyle(flutuante).visibility === 'visible'
    const destino = flutuanteVisivel ? flutuante : gatilhoRef.current
    destino?.focus({ preventScroll: true })
    if (!abertura) return
    // O iOS pode rolar a página atrás do painel ao abrir o teclado.
    if (Math.abs(window.scrollY - abertura.rolagemY) > 1) {
      window.scrollTo({ top: abertura.rolagemY, behavior: 'instant' })
    }
    // "Lista salva" só quando algo mudou: abrir e fechar não salva nada.
    const temItens = itensPendentes(obterEstadoCliente().itens).length > 0
    setAvisoVisivel(temItens && assinarLista() !== abertura.lista)
  }, [])

  const fecharAoNavegar = useCallback(() => {
    aberturaRef.current = null
    setAberto(false)
  }, [])

  const sumirAviso = useCallback(() => setAvisoVisivel(false), [])

  useEffect(() => {
    if (!visivel) return
    const abrirPeloEvento = (): void => abrir()
    window.addEventListener(EVENTO_ABRIR_MAVI, abrirPeloEvento)
    return () => window.removeEventListener(EVENTO_ABRIR_MAVI, abrirPeloEvento)
  }, [abrir, visivel])

  return (
    <>
      {visivel && avisoVisivel && <AvisoListaSalva posicao={posicao.aviso} aoSumir={sumirAviso} />}
      {visivel && (
        <MaviFlutuante
          botaoRef={botaoRef}
          aberto={aberto}
          posicao={posicao.flutuante}
          naHome={rota === ROTA_HOME}
          aoAbrir={() => abrir('widget')}
        />
      )}
      {jaAbriu && <JanelaMavi aberto={aberto && visivel} aoFechar={fechar} aoNavegar={fecharAoNavegar} />}
    </>
  )
}
