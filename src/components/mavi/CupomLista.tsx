import Link from 'next/link'
import type { ReactNode } from 'react'
import type { ItemListaGenerica } from '../../gondola/tipos'
import { HREF_COMPARAR_LISTA } from '../../lista-unificada'
import type { LinhaCard } from '../../mavi/contratos'
import { IconeAvancar, IconeMais, IconeMenos, IconePrancheta } from '../portal/Icones'
import { idItemDaLinha } from './conciliar-lista'
import { separarNomeMedida } from './rotulo-item-lista'
import { tituloDoCupom } from './textos-painel'

interface PropsCupomLista {
  itens: ItemListaGenerica[]
  linhas: LinhaCard[]
  /** Linhas cujas opções já estão num card da conversa: repetir aqui seria a mesma pergunta duas vezes. */
  linhasPerguntadas: ReadonlySet<string>
  carregando: boolean
  aoMudarQuantidade: (item: ItemListaGenerica, quantidade: number) => void
  aoEscolher: (linhaId: string, produtoId: string) => void
  /** O "Comparar preços"; ausente quando ele está fixo acima do campo (lista longa). */
  rodape?: ReactNode
}

export function CupomLista({
  itens,
  linhas,
  linhasPerguntadas,
  carregando,
  aoMudarQuantidade,
  aoEscolher,
  rodape,
}: PropsCupomLista) {
  const linhaPorItem = new Map(linhas.map((linha) => [idItemDaLinha(linha.linhaId), linha]))

  return (
    <section
      data-mavi-cupom=""
      aria-label="Sua lista montada pela Mavi"
      className="rounded-[20px] border border-mavi-borda bg-white p-4 shadow-sm"
    >
      <div className="flex items-center gap-3 pb-2">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-mavi-claro text-mavi-escuro">
          <IconePrancheta className="h-6 w-6" />
        </span>
        <h3 className="text-[17px] font-bold leading-6 text-mavi-texto">{tituloDoCupom(itens.length)}</h3>
      </div>
      <ul data-testid="itens-da-lista-mavi">
        {itens.map((item) => {
          const linha = linhaPorItem.get(item.id)
          return (
            <li key={item.id} className="border-t border-mavi-borda">
              <LinhaDoCupom item={item} carregando={carregando} aoMudarQuantidade={aoMudarQuantidade} />
              {linha && !linhasPerguntadas.has(linha.linhaId) && (
                <PendenciaDaLinha linha={linha} carregando={carregando} aoEscolher={aoEscolher} />
              )}
            </li>
          )
        })}
      </ul>
      {/* sticky: com o cupom maior que a área visível, o botão continua à vista */}
      {rodape && <div className="sticky bottom-0 bg-white pt-3">{rodape}</div>}
    </section>
  )
}

// O toque chega a 44px por um ::after invisível. No "+" ele para na borda da cápsula (4px de respiro)
// e compensa à esquerda: passando dela, a linha inteira transborda para o lado.
const TOQUE_DIMINUIR = 'after:-inset-1.5'
const TOQUE_AUMENTAR = 'after:-inset-y-1.5 after:-left-2 after:-right-1'
const BOTAO_SELETOR =
  "relative flex h-8 w-8 items-center justify-center rounded-full bg-white text-mavi-escuro shadow-sm after:absolute after:content-[''] disabled:cursor-wait"

function LinhaDoCupom({
  item,
  carregando,
  aoMudarQuantidade,
}: Pick<PropsCupomLista, 'carregando' | 'aoMudarQuantidade'> & { item: ItemListaGenerica }) {
  const { nome, medida } = separarNomeMedida(item.nome)
  const unidade = item.unidade ?? 'un'
  const passo = unidade === 'kg' || unidade === 'L' ? 0.5 : 1
  const quantidade = item.quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

  return (
    <div className="flex h-[52px] items-center gap-2">
      <p className="flex min-w-0 flex-1 items-baseline gap-1 text-base text-mavi-texto" title={item.nome}>
        <span className="truncate font-semibold">{nome}</span>
        {medida && <span className="shrink-0 whitespace-nowrap text-mavi-apoio">· {medida}</span>}
      </p>
      <div
        role="group"
        aria-label={`Quantidade de ${item.nome}`}
        className="flex h-10 shrink-0 items-center gap-1 rounded-full bg-[#F3F6F4] px-1"
      >
        <button
          type="button"
          disabled={carregando}
          onClick={() => aoMudarQuantidade(item, item.quantidade - passo)}
          aria-label={`Diminuir quantidade de ${item.nome}`}
          className={`${BOTAO_SELETOR} ${TOQUE_DIMINUIR}`}
        >
          <IconeMenos className="h-4 w-4" />
        </button>
        <span className="min-w-6 whitespace-nowrap text-center text-base font-semibold text-mavi-texto">
          {unidade === 'un' ? quantidade : `${quantidade} ${unidade}`}
        </span>
        <button
          type="button"
          disabled={carregando}
          onClick={() => aoMudarQuantidade(item, item.quantidade + passo)}
          aria-label={`Aumentar quantidade de ${item.nome}`}
          className={`${BOTAO_SELETOR} ${TOQUE_AUMENTAR}`}
        >
          <IconeMais className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}

function avisoDaLinha(linha: LinhaCard): string | null {
  if (linha.estado === 'ambiguo') return 'Qual você quer?'
  if (linha.estado === 'nao_encontrado') return 'Não achei esse'
  if (linha.estado === 'por_kg') return 'Por kg, fora do total de pacotes'
  if (linha.estado === 'sem_preco') return linha.motivoForaDoTotal
  return null
}

// Linha resolvida não mostra nada aqui; só a que depende da pessoa ou fica fora do total.
function PendenciaDaLinha({
  linha,
  carregando,
  aoEscolher,
}: Pick<PropsCupomLista, 'carregando' | 'aoEscolher'> & { linha: LinhaCard }) {
  const aviso = avisoDaLinha(linha)
  if (!aviso) return null
  const opcoes = linha.opcoes.filter((opcao) => opcao.produtoId !== linha.produtoId)

  return (
    <div className="pb-3">
      <p className="text-[13px] font-semibold leading-snug text-mavi-escuro">{aviso}</p>
      {opcoes.length > 0 && (
        <div className="mt-2 flex flex-col gap-2">
          {opcoes.map((opcao) => (
            <button
              key={opcao.produtoId}
              type="button"
              disabled={carregando}
              onClick={() => aoEscolher(linha.linhaId, opcao.produtoId)}
              className="min-h-[44px] rounded-xl border border-mavi-borda bg-mavi-suave px-3 py-2 text-left text-sm font-semibold leading-snug text-mavi-texto hover:border-mavi-primario disabled:opacity-60"
            >
              {opcao.rotulo}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

const COMPARAR =
  'flex h-14 w-full items-center rounded-2xl bg-mavi-primario px-4 text-[17px] font-semibold text-white hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50'

interface PropsBotaoComparar {
  comparaNaConversa: boolean
  nadaParaComparar: boolean
  aoComparar: () => void
}

/** Lista com item de fora da conversa compara em /lista, senão o total sairia sem ele e sem aviso. */
export function BotaoComparar({ comparaNaConversa, nadaParaComparar, aoComparar }: PropsBotaoComparar) {
  const conteudo = (
    <>
      <span aria-hidden="true" className="w-5 shrink-0" />
      <span className="flex-1 text-center">Comparar preços</span>
      <IconeAvancar className="h-5 w-5 shrink-0" />
    </>
  )
  if (!comparaNaConversa) {
    return (
      <Link href={HREF_COMPARAR_LISTA} className={COMPARAR}>
        {conteudo}
      </Link>
    )
  }
  return (
    <button type="button" disabled={nadaParaComparar} onClick={aoComparar} className={COMPARAR}>
      {conteudo}
    </button>
  )
}
