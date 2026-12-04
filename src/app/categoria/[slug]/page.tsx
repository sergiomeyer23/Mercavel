import ComDados from '../../../components/ComDados'
import { categoriasDoServidor } from '../../../servidor'
import Categoria from '../../../telas/Categoria'

// uma página estática para cada categoria da base
export function generateStaticParams() {
  return categoriasDoServidor.map((item) => ({ slug: item.slug }))
}

export default function Pagina() {
  return (
    <ComDados>
      <Categoria />
    </ComDados>
  )
}
