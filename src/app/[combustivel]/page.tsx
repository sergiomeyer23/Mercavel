import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import postosJson from '../../data/postos.json'
import { PAGINAS_COMBUSTIVEL, dadosDaPagina, metadadosDaPagina } from '../../paginas-combustivel'
import { validarPostos } from '../../postos'
import PaginaCombustivel from '../../telas/PaginaCombustivel'

// as três páginas (gasolina, etanol, gás de cozinha) são geradas no build; qualquer outro endereço da raiz dá 404
export const dynamicParams = false

export function generateStaticParams() {
  return PAGINAS_COMBUSTIVEL.map((p) => ({ combustivel: p.slug }))
}

function dados(slug: string) {
  const config = PAGINAS_COMBUSTIVEL.find((p) => p.slug === slug)
  return config ? dadosDaPagina(validarPostos(postosJson), config) : null
}

export async function generateMetadata({ params }: { params: Promise<{ combustivel: string }> }): Promise<Metadata> {
  const { combustivel } = await params
  const d = dados(combustivel)
  if (!d) return {}
  const { title, description } = metadadosDaPagina(d)
  return { title, description, alternates: { canonical: `/${combustivel}` }, openGraph: { title, description } }
}

export default async function Pagina({ params }: { params: Promise<{ combustivel: string }> }) {
  const { combustivel } = await params
  const d = dados(combustivel)
  if (!d) notFound()
  return <PaginaCombustivel dados={d} />
}
