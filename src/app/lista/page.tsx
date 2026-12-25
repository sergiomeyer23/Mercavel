import type { Metadata } from 'next'
import ComDados from '../../components/ComDados'
import Lista from '../../telas/Lista'

export const metadata: Metadata = {
  title: 'Lista de compras que compara a cesta',
  description:
    'Monte sua lista de compras e veja em qual mercado de Cascavel ela sai mais barata, com o total em cada mercado.',
  alternates: { canonical: '/lista' },
}

export default function Pagina() {
  return (
    <ComDados>
      <Lista />
    </ComDados>
  )
}
