import type { ModoClube } from '../calculos'
import { temPrecoDeClube } from '../data'
import type { PrecoDeClube } from '../types'
import { brl, condicaoDoClube } from '../utils'
import Chip from './Chip'

// acompanha todo valor que só vale com cadastro no clube
export function SeloClube({ clube }: { clube: PrecoDeClube }) {
  return (
    <span
      title={`preço só para quem é cadastrado no ${clube.name}`}
      className="inline-block whitespace-nowrap rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-semibold text-violet-700"
    >
      {clube.name}
    </span>
  )
}

// o resto do preço de clube: quanto paga quem não é cadastrado e a condição da oferta
export function DetalheClube({ clube, normal }: { clube: PrecoDeClube; normal: number }) {
  const condicao = condicaoDoClube(clube)
  return (
    <>
      <p className="min-w-36 text-xs font-normal text-gray-500">{brl(normal)} sem clube</p>
      <p className="text-[11px] font-normal text-violet-700">
        exige cadastro no clube{condicao ? ` · ${condicao}` : ''}
      </p>
    </>
  )
}

const OPCOES: { modo: ModoClube; texto: string }[] = [
  { modo: 'todos', texto: 'com e sem clube' },
  { modo: 'so-clube', texto: 'só preços de clube' },
  { modo: 'sem-clube', texto: 'ignorar preços de clube' },
]

export function FiltroClube({
  modo,
  onMudar,
  disponivel = temPrecoDeClube,
}: {
  modo: ModoClube
  onMudar: (modo: ModoClube) => void
  disponivel?: boolean
}) {
  if (!disponivel) return null
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="preços de clube">
      {OPCOES.map((o) => (
        <Chip key={o.modo} onClick={() => onMudar(o.modo)} ativo={modo === o.modo}>
          {o.texto}
        </Chip>
      ))}
    </div>
  )
}
