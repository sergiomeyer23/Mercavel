import { Suspense } from 'react'
import dynamic from 'next/dynamic'
import { Carregando } from '../../components/ComDados'
import BuscaLeve from '../../telas/BuscaLeve'

// Reversão simples num deploy sem alterar lista nem backup: defina NEXT_PUBLIC_BUSCA_LEGADA=1.
const USAR_BUSCA_LEGADA = process.env.NEXT_PUBLIC_BUSCA_LEGADA === '1'
const BuscaLegadaComDados = dynamic(() => import('../../components/BuscaLegadaComDados'))

export default function Pagina() {
  if (USAR_BUSCA_LEGADA) {
    return <BuscaLegadaComDados />
  }
  return (
    <Suspense fallback={<Carregando texto="abrindo a busca..." />}>
      <BuscaLeve />
    </Suspense>
  )
}
