import { useCarrossel } from '../../carrossel'
import { FotoDoCartao } from '../FotosDaPagina'
import type { Vertical } from '../../imagens'
import { Link } from '../../navegacao'
import type { ResumoPortal } from '../../resumo-portal'
import { brl } from '../../utils'
import { BrandName } from '../brand/BrandLogo'
import BrandSymbol from '../brand/BrandSymbol'

// Os três cartões da home, um por vertical. A base é a mesma; a faixa de 2 px no topo, a marca, o selo e o
// botão mudam de cor. As classes ficam escritas por extenso (o Tailwind só gera o que aparece no código).
interface Cartao {
  to: string
  nome: string
  vertical: Vertical
  selo: string
  faixa: string
  seloClasse: string
  botao: string
  dado: string
  apoio: string
}

const base =
  'group relative flex h-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#12191d]/80 p-6 backdrop-blur-md ' +
  'transition-transform duration-200 hover:-translate-y-1 motion-reduce:transition-none motion-reduce:hover:translate-y-0'

export default function VerticaisDoPortal({ resumo }: { resumo: ResumoPortal }) {
  // as três fotos dos cartões trocam juntas (uma a cada 6 s), cada cartão um passo à frente do vizinho
  const { indice, pausado, alternarPausa } = useCarrossel(3)
  const { mercavel, bombavel, medivel } = resumo
  const cartoes: Cartao[] = [
    {
      to: '/supermercados',
      nome: 'Mercavel',
      vertical: 'mercavel',
      selo: 'Supermercados',
      faixa: 'bg-emerald-500',
      seloClasse: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
      botao: 'border-emerald-400/60 text-emerald-300 group-hover:bg-emerald-500/10',
      dado: `${mercavel.produtos.toLocaleString('pt-BR')} produtos • ${mercavel.mercados} mercados`,
      apoio: mercavel.nomes.join(', '),
    },
    {
      to: '/bomba',
      nome: 'Bombavel',
      vertical: 'bombavel',
      selo: 'Combustíveis',
      faixa: 'bg-gradient-to-r from-[#008542] to-[#FDB913]',
      seloClasse: 'border-[#FDB913]/40 bg-[#008542]/25 text-[#FDB913]',
      botao: 'border-[#FDB913]/70 text-[#FDB913] group-hover:bg-[#008542]/30',
      dado: bombavel.gasolina
        ? `Gasolina a partir de ${brl(bombavel.gasolina.preco)} em ${bombavel.gasolina.coleta} • ${bombavel.postos} postos`
        : `${bombavel.postos} postos`,
      apoio: 'Gasolina, Etanol, Diesel, GLP • Dados ANP',
    },
    {
      to: '/medivel',
      nome: 'Medivel',
      vertical: 'medivel',
      selo: 'Medicamentos',
      faixa: 'bg-red-500',
      seloClasse: 'border-red-400/30 bg-red-500/10 text-red-300',
      botao: 'border-red-400/60 text-red-300 group-hover:bg-red-500/10',
      dado: `${medivel.precos.toLocaleString('pt-BR')} preços • ${medivel.farmacias} farmácias`,
      apoio: 'Genéricos, medicamentos de marca e itens de saúde',
    },
  ]

  return (
    <section aria-labelledby="verticais-titulo" className="mt-8 sm:mt-10">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id="verticais-titulo" className="text-lg font-bold tracking-tight text-white sm:text-2xl">
          Por categoria
        </h2>
        <button
          type="button"
          onClick={alternarPausa}
          aria-pressed={pausado}
          className="rounded-full px-2 py-2 text-sm font-semibold text-slate-200 [text-shadow:0_1px_4px_rgba(0,0,0,0.85)] hover:text-white"
        >
          {pausado ? 'Retomar fotos' : 'Pausar fotos'}
        </button>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {cartoes.map((c, n) => (
          <Link key={c.to} to={c.to} data-vertical={c.vertical} className={base}>
            <span aria-hidden="true" className={'absolute inset-x-0 top-0 z-10 h-0.5 ' + c.faixa} />
            <div aria-hidden="true" className="relative -mx-6 -mt-6 mb-5 h-32 overflow-hidden">
              <FotoDoCartao vertical={c.vertical} passo={n} indice={indice} className="absolute inset-0" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#12191d] via-[#12191d]/35 to-[#0b1114]/25" />
            </div>
            <div className="flex items-center gap-2.5 [--marca-lado:40px] sm:gap-3 sm:[--marca-lado:46px]">
              <BrandSymbol brand={c.vertical} size={46} className="marca-viva" />
              <div className="min-w-0">
                <p className="flex">
                  <BrandName brand={c.vertical} size={46} label={c.nome} />
                </p>
                <span className={'mt-1.5 inline-block rounded-full border px-2.5 py-0.5 text-[13px] font-semibold ' + c.seloClasse}>
                  {c.selo}
                </span>
              </div>
            </div>
            <p className="mt-5 text-base font-bold leading-snug text-white">{c.dado}</p>
            <p className="mt-1.5 flex-1 text-sm leading-snug text-slate-300">{c.apoio}</p>
            <span className={'mt-5 inline-flex w-fit items-center rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ' + c.botao}>
              Ver preços <span aria-hidden="true" className="ml-1.5">→</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
