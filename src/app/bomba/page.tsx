import type { Metadata } from 'next'
import Bombavel from '../../telas/Bombavel'

export const metadata: Metadata = {
  title: 'Bombavel - Menor preço de combustível em Cascavel (PR)',
  description:
    'Compare o preço da gasolina, do etanol, do diesel e do GLP nos postos de Cascavel (PR), com a data da coleta da ANP.',
  alternates: { canonical: '/bomba' },
}

export default function Pagina() {
  return <Bombavel />
}
