import type { Metadata } from 'next'
import { quedasNoServidor } from '../../servidor'
import Quedas from '../../telas/Quedas'

export const metadata: Metadata = {
  title: 'Baixou de verdade: ofertas reais nos mercados de Cascavel (PR) - Mercavel',
  description:
    'O que ficou mais barato de verdade esta semana nos supermercados de Cascavel (PR), comparado com o menor preço das últimas semanas. Sem promoção que só desfaz um aumento.',
  alternates: { canonical: '/quedas' },
}

// página estática: as quedas são medidas no build, a cada coleta, e o navegador não baixa a base
export default async function PaginaQuedas() {
  return <Quedas {...await quedasNoServidor()} />
}
