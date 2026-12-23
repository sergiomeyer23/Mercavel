import Economia from '../../telas/Economia'
import { resumoVerticaisNoServidor } from '../../servidor-verticais'

export default function Pagina() {
  const { postos, farmacias } = resumoVerticaisNoServidor()
  return <Economia postos={postos} farmacias={farmacias} />
}
