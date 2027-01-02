// Home com dados semeados para as evidências visuais (e2e/home-mobile.e2e.ts). A extensão
// .harness.tsx só vira rota no build com MERCAVEL_HARNESS_E2E=1; o de produção não enxerga este arquivo.
import { montarCenarioDaHome } from '../../../../e2e/cenarios-home'
import { dadosDoPortalNoServidor, resumoDoMenu } from '../../../servidor-portal'
import Portal from '../../../telas/Portal'

export const dynamic = 'force-dynamic'

export default async function PaginaDoHarness({ params }: { params: Promise<{ cenario: string }> }) {
  const { cenario } = await params
  const { dados, estado } = montarCenarioDaHome(cenario, dadosDoPortalNoServidor())
  return <Portal dados={dados} resumoMenu={resumoDoMenu(dados.resumo)} estado={estado} />
}
