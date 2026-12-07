import Categorias from '../../telas/Categorias'
import { resumoVerticaisNoServidor } from '../../servidor-verticais'

export default function Pagina() {
  const { postos, farmacias } = resumoVerticaisNoServidor()
  return <Categorias postos={postos} farmacias={farmacias} />
}
