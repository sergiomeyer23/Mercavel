import type { Metadata } from 'next'
import MeusRemedios from '../../../telas/MeusRemedios'

export const metadata: Metadata = {
  title: 'Meu remédio todo mês - Medivel',
  description:
    'Monte a lista dos remédios que você compra todo mês e veja em qual farmácia de Cascavel (PR) ela sai mais barata. A lista fica só no seu aparelho.',
  alternates: { canonical: '/medivel/meus-remedios' },
}

export default function Pagina() {
  return <MeusRemedios />
}
