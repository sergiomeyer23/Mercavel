import Image from 'next/image'
import Link from 'next/link'
import { useListaAtual } from '../../gondola/lista-atual'
import { HREF_BOTAO_LISTA_TOPO, rotuloBotaoListaTopo } from '../../lista-unificada'
import { IconeFechar, IconeLista, IconeVoltar } from '../portal/Icones'

// 40px visuais com 44px de toque
const ALVO_44 = "relative after:absolute after:-inset-0.5 after:content-['']"
// A pílula já passa de 44px na largura: estender os lados só inflaria o scrollWidth, como se o texto estivesse cortado
const ALVO_44_ALTURA = "relative after:absolute after:inset-x-0 after:-inset-y-0.5 after:content-['']"

/** Com `aoFechar` é o topo do painel; sem ele, o da tela cheia /mavi, com a seta de voltar. */
export function CabecalhoPainel({ aoFechar }: { aoFechar?: () => void }) {
  const { pendentes } = useListaAtual()
  const Titulo = aoFechar ? 'h2' : 'h1'

  return (
    <header
      data-mavi-arrastar={aoFechar ? '' : undefined}
      className={`flex shrink-0 items-center gap-2 border-b border-mavi-borda bg-white px-4 pb-3 ${aoFechar ? 'pt-2 max-lg:touch-none lg:pt-4' : 'pt-[calc(0.5rem+env(safe-area-inset-top))]'}`}
    >
      {!aoFechar && (
        <Link
          href="/"
          aria-label="Voltar para o Mercavel"
          className="-ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-mavi-texto hover:bg-mavi-fundo"
        >
          <IconeVoltar className="h-6 w-6" />
        </Link>
      )}
      <Image
        src="/mavi/oficial.svg"
        alt=""
        width={420}
        height={298}
        className="h-12 w-12 shrink-0 rounded-full border border-mavi-borda bg-mavi-suave object-cover"
        unoptimized
      />
      <div className="min-w-0 flex-1">
        <Titulo className="text-xl font-bold leading-6 text-mavi-texto">Mavi</Titulo>
        <p className="whitespace-nowrap text-sm leading-5 text-mavi-apoio">monta sua lista</p>
      </div>
      <Link
        href={HREF_BOTAO_LISTA_TOPO}
        className={`${ALVO_44_ALTURA} inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-mavi-claro px-3 text-[15px] font-semibold text-mavi-escuro`}
      >
        <IconeLista className="h-[18px] w-[18px] shrink-0 max-[374px]:hidden" />
        {rotuloBotaoListaTopo(pendentes.length)}
      </Link>
      {aoFechar && (
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar a Mavi"
          className={`${ALVO_44} flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F1F4F2] text-mavi-texto`}
        >
          <IconeFechar className="h-5 w-5" />
        </button>
      )}
    </header>
  )
}
