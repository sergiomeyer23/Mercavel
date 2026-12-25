import type { Metadata } from 'next'
import ComDados from '../../components/ComDados'
import Clubes from '../../telas/Clubes'

export const metadata: Metadata = {
  title: 'Preços de clube dos supermercados de Cascavel (PR) - Mercavel',
  description:
    'Todos os preços de clube de vantagens dos supermercados de Cascavel (PR), separados por clube, com o preço de quem não é cadastrado ao lado.',
  alternates: { canonical: '/clubes' },
}

export default function Pagina() {
  return (
    <ComDados>
      <Clubes />
    </ComDados>
  )
}
