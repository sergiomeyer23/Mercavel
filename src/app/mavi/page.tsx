import type { Metadata } from 'next'
import { MaviPagina } from '../../components/mavi/MaviAssistente'

export const metadata: Metadata = {
  title: 'Mavi - Monte sua lista e compare preços | Mercavel',
  description:
    'A Mavi, assistente de compras do Mercavel, monta sua lista pela conversa e compara o total nos mercados de Cascavel. Grátis e sem cadastro.',
  alternates: { canonical: '/mavi' },
}

export default function PaginaMavi() {
  return <MaviPagina />
}
