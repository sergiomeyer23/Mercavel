import Home from '../telas/Home'
import { resumoHomeNoServidor } from '../servidor'

// página estática: o resumo (números, médias por categoria e destaques) é calculado no build,
// então a home não baixa a base de preços
export default function PaginaInicial() {
  return <Home resumo={resumoHomeNoServidor()} />
}
