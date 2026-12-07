import type { Metadata } from 'next'
import BombaVel from '../../telas/BombaVel'

export const metadata: Metadata = {
  title: 'BombaVel - Menor preço de combustível em Cascavel (PR)',
  description:
    'Compare o preço da gasolina, do etanol, do diesel e do GLP nos postos de Cascavel (PR), com a data da coleta da ANP.',
}

export default function Pagina() {
  return <BombaVel />
}
