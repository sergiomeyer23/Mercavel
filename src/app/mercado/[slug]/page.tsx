import ComDados from '../../../components/ComDados'
import { mercadosDoServidor } from '../../../servidor'
import Mercado from '../../../telas/Mercado'

// uma página estática para cada mercado da base
export function generateStaticParams() {
  return mercadosDoServidor.map((item) => ({ slug: item.slug }))
}

export default function Pagina() {
  return (
    <ComDados>
      <Mercado />
    </ComDados>
  )
}
