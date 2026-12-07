import Dashboard from '../../telas/Dashboard'
import { resumoVerticaisNoServidor } from '../../servidor-verticais'

export default function Pagina() {
  const { postos, farmacias } = resumoVerticaisNoServidor()
  return <Dashboard postos={postos} farmacias={farmacias} />
}
