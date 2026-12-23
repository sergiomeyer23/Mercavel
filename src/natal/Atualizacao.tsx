import { IconeCheck } from '../components/portal/Icones'
import { formatarAtualizacao } from '../resumo-portal'
import type { DadosPortal } from '../servidor-portal'

/** a mesma linha da home: quantos lugares e quando os preços foram atualizados */
export default function Atualizacao({ dados, className = '' }: { dados: DadosPortal; className?: string }) {
  return (
    <p className={'flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm ' + className}>
      <IconeCheck className="h-4 w-4" />
      {dados.resumo.estabelecimentos} estabelecimentos
      {dados.atualizadoEm && (
        <span className="basis-full sm:basis-auto sm:border-l sm:border-current sm:pl-2">
          Atualizado em {formatarAtualizacao(dados.atualizadoEm)}
        </span>
      )}
    </p>
  )
}

export const diaDaAtualizacao = (dados: DadosPortal) =>
  dados.atualizadoEm ? formatarAtualizacao(dados.atualizadoEm).slice(0, 5) : null
