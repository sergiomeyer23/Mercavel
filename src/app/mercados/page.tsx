import Mercados from '../../telas/Mercados'
import { resumoVerticaisNoServidor } from '../../servidor-verticais'

export default function Pagina() {
  const { postos, farmacias } = resumoVerticaisNoServidor()
  return <Mercados postos={postos} farmacias={farmacias} />
}
