'use client'

import { useEffect, useRef } from 'react'
import { BalaoMensagem } from './BalaoMensagem'
import { CabecalhoPainel } from './CabecalhoPainel'
import { CampoMensagem } from './CampoMensagem'
import { CardExtra } from './CardExtra'
import { ComparacaoDaLista } from './ComparacaoDaLista'
import { BotaoComparar, CupomLista } from './CupomLista'
import { OpcoesIniciais } from './OpcoesIniciais'
import { saudacaoDaMavi } from './textos-painel'
import type { MensagemChat } from './tipos-painel'
import { useAlturaVisual } from './use-altura-visual'
import { useConversaMavi } from './use-conversa-mavi'

// Acima disto o cupom não cabe na tela e o "Comparar preços" sai dele para ficar fixo sobre o campo.
const MAX_ITENS_COM_BOTAO_NO_CUPOM = 5

/** /mavi: o mesmo painel em tela cheia, sem cabeçalho global, busca nem rodapé. */
export function MaviPagina() {
  const paginaRef = useRef<HTMLElement>(null)
  useAlturaVisual(true, paginaRef)

  return (
    <main
      ref={paginaRef}
      className="fixed inset-x-0 top-0 mx-auto flex h-[var(--mavi-altura-visual,100dvh)] w-full flex-col overflow-hidden bg-white lg:max-w-2xl lg:border-x lg:border-mavi-borda"
    >
      <PainelMavi />
    </main>
  )
}

interface PropsPainelMavi {
  aoFechar?: () => void
  /** O widget esconde o painel sem desmontar: true a cada vez que ele volta à tela. */
  focarCampo?: boolean
}

function abreVezDaMavi(mensagens: readonly MensagemChat[], indice: number): boolean {
  return mensagens[indice].autor === 'mavi' && mensagens[indice - 1]?.autor !== 'mavi'
}

export function PainelMavi({ aoFechar, focarCampo = false }: PropsPainelMavi) {
  const conversa = useConversaMavi(focarCampo)
  const { mensagens, pendentes, cardsExtras, cardLista, cardTotais, carregando, comparacaoVisivel } = conversa
  const campoRef = useRef<HTMLTextAreaElement>(null)
  const rolagemRef = useRef<HTMLDivElement>(null)
  const vezAtualRef = useRef<HTMLDivElement>(null)
  const comparacaoRef = useRef<HTMLDivElement>(null)

  const iniciada = mensagens.length > 0
  const linhas = cardLista?.linhas ?? []
  const temCupom = iniciada && pendentes.length > 0
  const botaoFixo = temCupom && pendentes.length > MAX_ITENS_COM_BOTAO_NO_CUPOM
  const extrasVisiveis = iniciada ? cardsExtras : cardsExtras.filter((card) => card.tipo === 'modo_manual')
  const linhasPerguntadas = new Set(
    extrasVisiveis.flatMap((card) => (card.tipo === 'opcoes_item' ? [card.linhaId] : [])),
  )
  const temTotais = !!cardTotais && (cardTotais.completos.length > 0 || cardTotais.incompletos.length > 0)
  const comparacao = temCupom && comparacaoVisivel && temTotais ? cardTotais : null
  const mostraComparacao = comparacao !== null

  // A vez atual (última fala da pessoa em diante) ocupa a área visível inteira: a resposta e o cupom
  // aparecem juntos, sem um pedaço da conversa antiga cortado no topo.
  const corte = Math.max(mensagens.map((mensagem) => mensagem.autor).lastIndexOf('pessoa'), 0)

  // No toque, focar o campo abriria o teclado por cima das opções: lá o foco fica no diálogo.
  useEffect(() => {
    if (focarCampo && window.matchMedia('(pointer: fine)').matches) {
      campoRef.current?.focus({ preventScroll: true })
    }
  }, [focarCampo])

  useEffect(() => {
    const rolagem = rolagemRef.current
    if (rolagem && vezAtualRef.current) rolagem.scrollTo({ top: vezAtualRef.current.offsetTop })
  }, [mensagens.length, focarCampo])

  useEffect(() => {
    const rolagem = rolagemRef.current
    if (mostraComparacao && rolagem && comparacaoRef.current) {
      rolagem.scrollTo({ top: comparacaoRef.current.offsetTop - 12 })
    }
  }, [mostraComparacao])

  function focar() {
    campoRef.current?.focus({ preventScroll: true })
  }

  const botaoComparar = (
    <BotaoComparar
      comparaNaConversa={conversa.comparaNaConversa}
      nadaParaComparar={cardLista !== null && !linhas.some((linha) => linha.entraNoTotal)}
      aoComparar={conversa.compararPrecos}
    />
  )

  function desenharMensagem(mensagem: MensagemChat, indice: number) {
    return (
      <BalaoMensagem
        key={mensagem.id}
        autor={mensagem.autor}
        texto={mensagem.texto}
        comAvatar={abreVezDaMavi(mensagens, indice)}
      />
    )
  }

  return (
    <>
      <CabecalhoPainel aoFechar={aoFechar} />

      <section
        aria-label="Conversa com a Mavi"
        className="flex min-h-0 min-w-0 flex-1 flex-col bg-gradient-to-b from-white to-mavi-claro"
      >
        <div
          ref={rolagemRef}
          data-testid="conversa-mavi"
          className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain"
        >
          {corte > 0 && (
            <div className="flex flex-col gap-3 px-4 pt-4">
              {mensagens.slice(0, corte).map(desenharMensagem)}
            </div>
          )}
          <div ref={vezAtualRef} className="flex min-h-full flex-col gap-3 px-4 pb-2 pt-4">
            {!iniciada && (
              <>
                <BalaoMensagem autor="mavi" texto={saudacaoDaMavi(pendentes.length)} comAvatar />
                <OpcoesIniciais
                  temPendentes={pendentes.length > 0}
                  carregando={carregando}
                  aoContinuar={conversa.continuarLista}
                  aoComecarDoZero={() => void conversa.comecarDoZero()}
                  aoSugerir={conversa.enviarMensagem}
                  aoFocarCampo={focar}
                />
              </>
            )}
            {mensagens.slice(corte).map((mensagem, indice) => desenharMensagem(mensagem, corte + indice))}
            {iniciada && carregando && (
              <p role="status" className="mr-auto rounded-full bg-white px-4 py-2 text-sm text-mavi-apoio">
                A Mavi está pensando…
              </p>
            )}
            {extrasVisiveis.map((card, indice) => (
              <CardExtra key={`${card.tipo}-${indice}`} card={card} aoEscolher={conversa.escolherOpcao} />
            ))}
            {temCupom && (
              <div>
                <CupomLista
                  itens={pendentes}
                  linhas={linhas}
                  linhasPerguntadas={linhasPerguntadas}
                  carregando={carregando}
                  aoMudarQuantidade={conversa.mudarQuantidade}
                  aoEscolher={conversa.escolherOpcao}
                  rodape={botaoFixo ? undefined : botaoComparar}
                />
                <button
                  type="button"
                  onClick={focar}
                  className="mx-auto flex min-h-[44px] items-center px-4 text-base font-semibold text-mavi-escuro"
                >
                  + Adicionar mais itens
                </button>
              </div>
            )}
            {comparacao && (
              <div ref={comparacaoRef}>
                <ComparacaoDaLista linhas={linhas} totais={comparacao} />
              </div>
            )}
          </div>
        </div>

        <div className="shrink-0 px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3">
          {botaoFixo && <div className="pb-3">{botaoComparar}</div>}
          <CampoMensagem campoRef={campoRef} aoEnviar={conversa.enviarMensagem} />
        </div>
      </section>
    </>
  )
}
