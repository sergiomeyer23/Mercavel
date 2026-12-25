import type { Metadata } from 'next'
import Portal from '../telas/Portal'
import { dadosDoPortalNoServidor } from '../servidor-portal'

export const metadata: Metadata = {
  title: 'Mercavel, Bombavel e Medivel - Compare preços em Cascavel (PR)',
  description:
    'Compare preços em Cascavel (PR): supermercados (Mercavel), combustíveis (Bombavel) e remédios (Medivel), cada preço com a data da coleta.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Mercavel, Bombavel e Medivel - Compare preços em Cascavel (PR)',
    description: 'Supermercados, combustíveis e remédios: veja onde cada compra custa menos, com a data de cada preço.',
  },
}

// página estática: os números dos cartões e do radar são calculados no build, então a home não baixa base nenhuma
export default function PaginaInicial() {
  return <Portal dados={dadosDoPortalNoServidor()} />
}
