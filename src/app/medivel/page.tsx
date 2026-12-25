import type { Metadata } from 'next'
import Medivel from '../../telas/Medivel'

export const metadata: Metadata = {
  title: 'Medivel - Preço de remédios nas farmácias de Cascavel (PR)',
  description:
    'Compare o preço de remédios nas farmácias de Cascavel (PR) e envie preços fotografando a etiqueta.',
  alternates: { canonical: '/medivel' },
}

export default function Pagina() {
  return <Medivel />
}
