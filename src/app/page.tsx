import type { Metadata } from 'next'
import Portal from '../telas/Portal'
import { dadosDoPortalNoServidor, resumoDoMenu } from '../servidor-portal'

export const metadata: Metadata = {
  title: 'Mercavel - Onde está mais barato em Cascavel hoje?',
  description:
    'Compare o preço do mesmo produto nos mercados de Cascavel antes de sair de casa. De graça, sem cadastro, cada preço com a data da coleta.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Mercavel - Onde está mais barato em Cascavel hoje?',
    description: 'Compare o preço do mesmo produto nos mercados de Cascavel antes de sair de casa. De graça, sem cadastro.',
  },
}

// página estática: os números dos cartões e do radar são calculados no build, então a home não baixa base nenhuma
export default function PaginaInicial() {
  const dados = dadosDoPortalNoServidor()
  return <Portal dados={dados} resumoMenu={resumoDoMenu(dados.resumo)} />
}
