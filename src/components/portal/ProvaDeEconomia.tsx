import type { ReactNode } from 'react'
import { diaDaAtualizacao } from '../../diferencas-home'
import type { RadarPortal } from '../../resumo-portal'
import { IconeCofre } from './Icones'

interface PropsProva {
  /** null quando não há o que calcular: o cartão some em vez de mostrar número velho. */
  economia: RadarPortal['economia']
  mercados: number
}

/** "Economia média de 16%" na primeira tela (Figura 1). */
export function CartaoDeProva({
  economia,
  mercados,
  carregando = false,
}: PropsProva & { carregando?: boolean }) {
  if (carregando) {
    return (
      <div
        role="status"
        aria-label="Carregando economia média"
        className="mt-3 h-[74px] max-[380px]:h-[94px] rounded-[18px] bg-mavi-suave motion-safe:animate-pulse"
      />
    )
  }
  if (!economia || mercados === 0) return null
  return (
    <div className="mt-3 flex h-[74px] items-center gap-2 rounded-[18px] border border-mavi-claro bg-mavi-suave px-3 max-[380px]:h-[94px]">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-mavi-escuro">
        <IconeCofre className="h-5 w-5" />
      </span>
      <p className="min-w-0">
        <span className="block text-[17px] font-semibold leading-6 text-mavi-escuro">
          Economia média de <strong className="text-xl font-extrabold">{economia.percentual}%</strong>
        </span>{' '}
        <span className="block text-[13px] leading-5 tracking-tight text-mavi-apoio">
          em {economia.produtos.toLocaleString('pt-BR')} produtos de {mercados} mercados de Cascavel
        </span>
      </p>
    </div>
  )
}

/** Três números da mesma fonte do cartão; o que não existir sai da linha. */
export function LinhaDeProva({ economia, mercados, coletadoEm }: PropsProva & { coletadoEm: string | null }) {
  const numeros: { valor: ReactNode; rotulo: string }[] = []
  if (economia) numeros.push({ valor: economia.produtos.toLocaleString('pt-BR'), rotulo: 'produtos' })
  if (mercados > 0) numeros.push({ valor: mercados, rotulo: 'mercados' })
  if (coletadoEm) numeros.push({ valor: diaDaAtualizacao(coletadoEm), rotulo: 'última coleta' })
  if (numeros.length === 0) return null
  return (
    <dl data-testid="linha-de-prova" className="mt-5 flex divide-x divide-mavi-borda">
      {numeros.map(({ valor, rotulo }) => (
        <div key={rotulo} className="flex flex-1 flex-col-reverse px-2 text-center">
          <dt className="text-[13px] leading-5 text-mavi-apoio">{rotulo}</dt>
          <dd className="text-2xl font-extrabold leading-8 text-mavi-texto tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}
