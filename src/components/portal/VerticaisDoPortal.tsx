import type { ReactNode } from 'react'
import { Link } from '../../navegacao'
import type { ResumoPortal } from '../../resumo-portal'
import { brl } from '../../utils'
import { IconeBombaPetrobras, IconeCapsula, IconeCarrinhoVerde } from './Icones'

// Os três cartões da home, um por vertical. A base é a mesma; a faixa de 2 px no topo, o ícone, o selo e o
// botão mudam de cor. As classes ficam escritas por extenso (o Tailwind só gera o que aparece no código).
interface Cartao {
  to: string
  nome: string
  selo: string
  icone: ReactNode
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
  const { mercavel, bombavel, medivel } = resumo
  const cartoes: Cartao[] = [
    {
      to: '/supermercados',
      nome: 'Mercavel',
      selo: 'Supermercados',
      icone: <IconeCarrinhoVerde className="h-11 w-11" />,
      faixa: 'bg-emerald-500',
      seloClasse: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
      botao: 'border-emerald-400/60 text-emerald-300 group-hover:bg-emerald-500/10',
      dado: `${mercavel.produtos.toLocaleString('pt-BR')} produtos • ${mercavel.mercados} mercados`,
      apoio: mercavel.nomes.join(', '),
    },
    {
      to: '/bomba',
      nome: 'BombaVel',
      selo: 'Combustíveis',
      icone: <IconeBombaPetrobras className="h-11 w-11" />,
      faixa: 'bg-gradient-to-r from-[#008542] to-[#FDB913]',
      seloClasse: 'border-[#FDB913]/40 bg-[#008542]/25 text-[#FDB913]',
      botao: 'border-[#FDB913]/70 text-[#FDB913] group-hover:bg-[#008542]/30',
      dado: bombavel.gasolina
        ? `Gasolina a partir de ${brl(bombavel.gasolina.preco)} • ${bombavel.postos} postos`
        : `${bombavel.postos} postos`,
      apoio: 'Gasolina, Etanol, Diesel, GLP • Dados ANP',
    },
    {
      to: '/medivel',
      nome: 'Medivel',
      selo: 'Medicamentos',
      icone: <IconeCapsula className="h-11 w-11" />,
      faixa: 'bg-red-500',
      seloClasse: 'border-red-400/30 bg-red-500/10 text-red-300',
      botao: 'border-red-400/60 text-red-300 group-hover:bg-red-500/10',
      dado: `${medivel.precos.toLocaleString('pt-BR')} preços • ${medivel.farmacias} farmácias`,
      apoio: 'Genéricos, medicamentos de marca e itens de saúde',
    },
  ]

  return (
    <section aria-labelledby="verticais-titulo" className="mt-10 sm:mt-14">
      <h2 id="verticais-titulo" className="sr-only">
        Compare preços em Cascavel
      </h2>
      <div className="grid gap-4 md:grid-cols-3">
        {cartoes.map((c) => (
          <Link key={c.to} to={c.to} className={base}>
            <span aria-hidden="true" className={'absolute inset-x-0 top-0 h-0.5 ' + c.faixa} />
            <div className="flex items-center gap-3">
              {c.icone}
              <div className="min-w-0">
                <p className="text-xl font-bold tracking-tight text-white">{c.nome}</p>
                <span className={'mt-1 inline-block rounded-full border px-2.5 py-0.5 text-[13px] font-semibold ' + c.seloClasse}>
                  {c.selo}
                </span>
              </div>
            </div>
            <p className="mt-5 text-base font-bold leading-snug text-white">{c.dado}</p>
            <p className="mt-1.5 flex-1 text-sm leading-snug text-slate-300">{c.apoio}</p>
            <span className={'mt-5 inline-flex w-fit items-center rounded-lg border px-4 py-2 text-sm font-semibold transition-colors ' + c.botao}>
              Ver Preços <span aria-hidden="true" className="ml-1.5">→</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}
