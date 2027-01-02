'use client'

import { useCesta } from '../../context/BasketContext'
import { dataJuntoAoPreco } from '../../diferencas-home'
import { registrarEvento } from '../../eventos'
import { useListaAtual } from '../../gondola/lista-atual'
import { Link } from '../../navegacao'
import type { DiferencaPortal, PrecoDaDiferenca } from '../../resumo-portal'
import { brl } from '../../utils'
import FotoProduto from '../FotoProduto'
import { IconeCheck, IconeMais } from './Icones'

interface PropsLinhaDiferenca {
  item: DiferencaPortal
  coletaDaSecao: string | null
  /** null até a página abrir no navegador: o HTML do build não sabe a data de hoje. */
  agora: Date | null
  aoAbrir: () => void
}

// Selo em cima e botão logo abaixo deixam, entre uma linha e outra, o vão onde o avatar da Mavi
// encosta sem cobrir nada (use-lugar-livre.ts). Do preço maior até a linha seguinte há 48px, onde cabe a
// barra "Adicionado para comparar" (use-lugar-do-aviso.ts). Mudou a altura daqui? Rode e2e/home-mobile*.
export function LinhaDiferenca({ item, coletaDaSecao, agora, aoAbrir }: PropsLinhaDiferenca) {
  const { menor, maior } = item
  const proporcao = Math.round((menor.preco / maior.preco) * 1000) / 10

  return (
    <li className="relative flex gap-3 max-[380px]:gap-2 rounded-[18px] border border-mavi-borda bg-white p-3">
      <FotoProduto
        produto={{
          name: item.nome,
          imageUrl: item.imagem,
          subcategory: item.subcategoria,
          categoryId: item.categoria,
        }}
      />
      <div className="min-w-0 flex-1">
        <Link
          to={`/produto/${item.id}`}
          onClick={aoAbrir}
          aria-label={`Ver comparação de ${item.nome} com menor preço de ${brl(menor.preco)} no ${menor.mercado} e maior preço de ${brl(maior.preco)} no ${maior.mercado}`}
          className="line-clamp-2 text-base font-bold leading-5 text-mavi-texto after:absolute after:inset-0 after:rounded-[18px] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-mavi-escuro"
        >
          {item.nome}
        </Link>
        <PrecoNoMercado
          preco={menor}
          data={dataJuntoAoPreco(menor.coletadoEm, coletaDaSecao, agora)}
          classe="mt-1 leading-7"
          classeDoValor="text-[21px] max-[380px]:text-xl font-extrabold text-mavi-escuro"
        />
        <PrecoNoMercado
          preco={maior}
          data={dataJuntoAoPreco(maior.coletadoEm, coletaDaSecao, agora)}
          classe="leading-5"
          classeDoValor="text-sm text-mavi-apoio"
        />
        <div
          aria-hidden="true"
          data-testid="barra-proporcao"
          data-decorativo
          className="mt-2 h-1.5 rounded-full bg-mavi-borda"
        >
          <div className="h-full rounded-full bg-mavi-primario" style={{ width: `${proporcao}%` }} />
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <span className="whitespace-nowrap rounded-full bg-mavi-claro px-2 text-[13px] font-bold leading-6 text-mavi-escuro tabular-nums">
          -{brl(item.diferenca)}
        </span>
        <BotaoAdicionar id={item.id} nome={item.nome} />
      </div>
    </li>
  )
}

interface PropsPrecoNoMercado {
  preco: PrecoDaDiferenca
  data: string | null
  classe: string
  classeDoValor: string
}

/**
 * O preço nunca encolhe; quem cede espaço é o nome do mercado. Com data, mercado e data descem juntos
 * para a linha de baixo quando não cabem: preço velho com o mercado cortado seria meio disfarce.
 */
function PrecoNoMercado({ preco, data, classe, classeDoValor }: PropsPrecoNoMercado) {
  return (
    <p className={`flex items-baseline gap-x-1 ${data ? 'flex-wrap' : ''} ${classe}`}>
      <span className={`shrink-0 whitespace-nowrap tabular-nums ${classeDoValor}`}>{brl(preco.preco)}</span>
      <span className="flex min-w-0 max-w-full items-baseline gap-1 leading-5 text-mavi-apoio">
        <span className="min-w-0 truncate text-sm max-[380px]:text-[13px] max-[380px]:tracking-tight">
          · {preco.mercado}
        </span>
        {data && <span className="shrink-0 text-xs">· {data}</span>}
      </span>
    </p>
  )
}

function BotaoAdicionar({ id, nome }: { id: string; nome: string }) {
  const { itens, adicionar } = useCesta()
  const { pendentes } = useListaAtual()
  // O + põe nos dois lugares; quem tirou de um deles pode pôr de novo.
  const adicionado = itens.some((i) => i.productId === id) && pendentes.some((i) => i.produtoId === id)

  return (
    <button
      type="button"
      aria-label={adicionado ? `${nome} já está na lista` : `Adicionar ${nome} para comparar`}
      data-adicionado={adicionado}
      onClick={() => {
        adicionar(id, nome)
        registrarEvento('produto_adicionado_cesta', { produtoId: id, origem: 'home' })
      }}
      className="relative z-10 flex h-11 w-11 items-center justify-center rounded-full"
    >
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors duration-150 motion-reduce:transition-none ${adicionado ? 'bg-mavi-escuro text-white' : 'bg-mavi-claro text-mavi-escuro'}`}
      >
        {adicionado ? <IconeCheck className="h-5 w-5" /> : <IconeMais className="h-5 w-5" />}
      </span>
    </button>
  )
}
