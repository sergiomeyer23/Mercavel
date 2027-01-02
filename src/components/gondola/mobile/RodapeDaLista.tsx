import coletas from '../../../data/coletas.json'
import { textoSemPreco } from '../../../gondola/lista-mobile-regras'
import type { ResumoDaLista } from '../../../gondola/lista-mobile-regras'
import { brl } from '../../../utils'
import { IconeAvancar } from '../../portal/Icones'

/** Mercados com coleta de preço hoje: entrou ou saiu um da base, o botão acompanha. */
const TOTAL_DE_MERCADOS = Object.keys(coletas).length

interface PropsDoRodape {
  resumo: ResumoDaLista
  offline: boolean
  /** Teclado aberto: o rodapé sai da frente do campo e volta quando ele fecha. */
  recolhido: boolean
  aoComparar: () => void
  aoFecharCompra: () => void
}

export function RodapeDaLista({ resumo, offline, recolhido, aoComparar, aoFecharCompra }: PropsDoRodape) {
  const vazia = resumo.totalItens === 0
  const todosPegos = !vazia && resumo.pegos === resumo.totalItens
  const aviso = textoSemPreco(resumo.semPreco)

  return (
    <div
      data-rodape-da-lista=""
      className={`fixed inset-x-0 bottom-0 z-40 rounded-t-2xl bg-white px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-6px_20px_rgba(6,26,42,0.08)] tela-baixa:pb-[calc(6px+env(safe-area-inset-bottom))] tela-baixa:pt-1 ${recolhido ? 'hidden' : ''}`}
    >
      {!vazia && (
        <div className="pb-2 tela-baixa:pb-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <p className="flex items-baseline gap-1.5">
              <span className="text-[13px] text-mavi-apoio">{resumo.rotuloTotal}</span>
              <span
                data-testid="total-da-lista"
                className="text-2xl font-extrabold leading-7 tabular-nums text-mavi-texto tela-baixa:leading-6"
              >
                {brl(resumo.total)}
              </span>
            </p>
            <p data-testid="total-dos-pegos" className="text-[13px] tabular-nums text-mavi-apoio">
              Pegos {brl(resumo.totalPegos)}
            </p>
          </div>
          {aviso && <p className="text-[13px] leading-[18px] text-mavi-apoio">{aviso}</p>}
        </div>
      )}
      <BotaoDoRodape
        vazia={vazia}
        todosPegos={todosPegos}
        offline={offline}
        aoComparar={aoComparar}
        aoFecharCompra={aoFecharCompra}
      />
    </div>
  )
}

interface PropsDoBotao extends Pick<PropsDoRodape, 'offline' | 'aoComparar' | 'aoFecharCompra'> {
  vazia: boolean
  todosPegos: boolean
}

const BOTAO =
  'flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-mavi-escuro px-4 text-[17px] font-bold text-white disabled:bg-[#E1E7E3] disabled:text-mavi-apoio tela-baixa:h-12'

function BotaoDoRodape({ vazia, todosPegos, offline, aoComparar, aoFecharCompra }: PropsDoBotao) {
  if (vazia) {
    return (
      <button type="button" disabled className={BOTAO}>
        Adicione itens para comparar
      </button>
    )
  }
  // Fechar a compra funciona sem internet: no caixa é quando o sinal costuma faltar.
  if (todosPegos) {
    return (
      <button type="button" onClick={aoFecharCompra} className={BOTAO}>
        Fechar compra / Conferir no caixa
      </button>
    )
  }
  if (offline) {
    return (
      <button type="button" disabled className={BOTAO}>
        Comparar precisa de internet
      </button>
    )
  }
  return (
    <button type="button" onClick={aoComparar} className={BOTAO}>
      Comparar nos {TOTAL_DE_MERCADOS} mercados
      <IconeAvancar className="h-5 w-5 shrink-0" />
    </button>
  )
}
