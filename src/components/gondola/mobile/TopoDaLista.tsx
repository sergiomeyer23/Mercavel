import BrandLogo from '../../brand/BrandLogo'
import type { ResumoDaLista } from '../../../gondola/lista-mobile-regras'
import { Link } from '../../../navegacao'
import { contarItens } from '../../mavi/textos-painel'
import { IconeChevronBaixo, IconeCompartilhar, IconeTresPontos } from './IconesDaLista'

const BOTAO_DO_TOPO = 'flex h-11 w-11 items-center justify-center rounded-full text-mavi-texto'

interface PropsCabecalho {
  aoCompartilhar: () => void
  aoAbrirAcoes: () => void
}

export function CabecalhoDaLista({ aoCompartilhar, aoAbrirAcoes }: PropsCabecalho) {
  return (
    <header className="flex h-14 items-center justify-between border-b border-mavi-borda pl-4 pr-1.5 tela-baixa:h-[45px]">
      <Link to="/" aria-label="página inicial" className="flex min-h-[44px] items-center">
        <BrandLogo brand="mercavel" size={32} theme="light" />
      </Link>
      <div className="flex items-center">
        <button
          type="button"
          aria-label="Compartilhar lista"
          aria-haspopup="dialog"
          onClick={aoCompartilhar}
          className={BOTAO_DO_TOPO}
        >
          <IconeCompartilhar className="h-6 w-6" />
        </button>
        <button
          type="button"
          aria-label="Ações da lista"
          aria-haspopup="dialog"
          onClick={aoAbrirAcoes}
          className={BOTAO_DO_TOPO}
        >
          <IconeTresPontos className="h-6 w-6" />
        </button>
      </div>
    </header>
  )
}

interface PropsTitulo {
  nome: string
  resumo: ResumoDaLista
  aoTrocarLista: () => void
}

export function TituloDaLista({ nome, resumo, aoTrocarLista }: PropsTitulo) {
  const { totalItens, pegos } = resumo
  return (
    <div className="flex items-end justify-between gap-3 px-4 pb-0.5 pt-1.5 tela-baixa:py-0">
      {/* O botão cobre nome e contagem: tocar em qualquer ponto do título abre a troca de lista. */}
      <div className="relative min-w-0">
        <div className="flex items-center gap-1">
          <h1 className="line-clamp-2 break-words text-[28px] font-extrabold leading-8 tracking-tight text-mavi-texto tela-baixa:leading-7">
            {nome}
          </h1>
          <IconeChevronBaixo className="h-5 w-5 shrink-0 text-mavi-texto" />
        </div>
        <p className="text-sm leading-5 text-mavi-apoio tela-baixa:leading-4">{contarItens(totalItens)}</p>
        <button
          type="button"
          aria-label="Trocar de lista"
          aria-haspopup="dialog"
          onClick={aoTrocarLista}
          className="absolute inset-0 rounded-lg"
        />
      </div>
      {totalItens > 0 && (
        <div className="w-[140px] shrink-0 pb-1.5">
          <p className="text-right text-sm font-semibold leading-5 text-mavi-texto">
            {pegos} de {totalItens} pegos
          </p>
          <BarraDeProgresso pegos={pegos} total={totalItens} className="mt-1 h-1.5 rounded-full" />
        </div>
      )}
    </div>
  )
}

interface PropsProgresso {
  pegos: number
  total: number
  className: string
}

export function BarraDeProgresso({ pegos, total, className }: PropsProgresso) {
  return (
    <div aria-hidden="true" className={`overflow-hidden bg-[#E1E7E3] ${className}`}>
      <div
        className="h-full origin-left rounded-full bg-mavi-primario transition-transform duration-[180ms] ease-out motion-reduce:transition-none"
        style={{ transform: `scaleX(${total > 0 ? pegos / total : 0})` }}
      />
    </div>
  )
}
