import { dadosDoPortalNoServidor, resumoDoMenu } from '../../../servidor-portal'

// Gerada no build. As páginas internas só pedem estes três números quando o menu abre, para nenhuma
// delas carregar as bases de combustível e farmácia por causa da descrição.
export const dynamic = 'force-static'

export function GET(): Response {
  return Response.json(resumoDoMenu(dadosDoPortalNoServidor().resumo))
}
