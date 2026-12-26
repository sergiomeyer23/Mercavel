import { Suspense } from 'react'
import type { Metadata } from 'next'
import ListaHub from '../../telas/ListaHub'

export const metadata: Metadata = {
  title: 'Lista de compras — mercado, Gôndola × Caixa e comparação',
  description:
    'Monte sua lista livre no mercado para conferir Gôndola × Caixa ou compare seus itens entre os supermercados de Cascavel. Sem login.',
  alternates: { canonical: '/lista' },
}

export default function Pagina() {
  return (
    <div data-mercavel-pagina="lista">
      <Suspense fallback={<div className="py-10 text-center text-sm text-slate-500">Carregando lista...</div>}>
        <ListaHub offlineAtivo={process.env.MERCAVEL_LISTA_OFFLINE !== '0'} />
      </Suspense>
    </div>
  )
}
