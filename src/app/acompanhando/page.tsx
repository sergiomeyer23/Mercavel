import type { Metadata } from 'next'
import ComDados from '../../components/ComDados'
import Acompanhando from '../../telas/Acompanhando'

export const metadata: Metadata = {
  title: 'Preços que você acompanha - Mercavel',
  description: 'Marque produtos dos supermercados de Cascavel (PR) e veja quais ficaram mais baratos desde a última visita.',
}

export default function Pagina() {
  return (
    <ComDados>
      <Acompanhando />
    </ComDados>
  )
}
