import type { Metadata } from 'next'
import Mercavel from '../../telas/Mercavel'
import { resumoHomeNoServidor } from '../../servidor'

export const metadata: Metadata = {
  title: 'Mercavel - Compare preços de supermercados em Cascavel (PR)',
  description:
    'Mercavel: comparador de preços de supermercados de Cascavel (PR). Veja em qual mercado a sua cesta sai mais barata e de onde vem cada preço.',
  alternates: { canonical: '/supermercados' },
}

// página estática: o resumo (números, médias por categoria e destaques) é calculado no build,
// então a página não baixa a base de preços
export default function PaginaMercavel() {
  return <Mercavel resumo={resumoHomeNoServidor()} />
}
