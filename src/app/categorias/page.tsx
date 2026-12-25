import type { Metadata } from 'next'
import Categorias from '../../telas/Categorias'
import { resumoVerticaisNoServidor } from '../../servidor-verticais'

export const metadata: Metadata = {
  title: 'Categorias de supermercados, combustíveis e farmácias - Mercavel',
  description: 'Explore categorias e médias de preços em Cascavel (PR).',
  alternates: { canonical: '/categorias' },
}

export default function Pagina() {
  const { postos, farmacias } = resumoVerticaisNoServidor()
  return <Categorias postos={postos} farmacias={farmacias} />
}
