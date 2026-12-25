import { Suspense } from 'react'
import type { Metadata } from 'next'
import ListaHub from '../../telas/ListaHub'

export const metadata: Metadata = {
  title: 'Lista de compras e conferência Gôndola × Caixa',
  description:
    'Monte sua lista livre, anote o preço da gôndola e confira no caixa se o valor bateu. Salva no seu celular, sem login.',
  alternates: { canonical: '/lista' },
}

export default function Pagina() {
  return (
    <Suspense fallback={<div className="py-10 text-center text-sm text-slate-500">Carregando lista...</div>}>
      <ListaHub />
    </Suspense>
  )
}
