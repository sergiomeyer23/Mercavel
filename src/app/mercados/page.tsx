import type { Metadata } from 'next'
import Mercados from '../../telas/Mercados'
import { resumoVerticaisNoServidor } from '../../servidor-verticais'

export const metadata: Metadata = {
  title: 'Estabelecimentos monitorados em Cascavel (PR) - Mercavel',
  description: 'Supermercados, postos de combustível e farmácias de Cascavel (PR) monitorados no Mercavel, com data de coleta.',
  alternates: { canonical: '/mercados' },
}

export default function Pagina() {
  const { postos, farmacias } = resumoVerticaisNoServidor()
  return <Mercados postos={postos} farmacias={farmacias} />
}
