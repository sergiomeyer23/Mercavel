import { permanentRedirect } from 'next/navigation'
import { urlListaDeCesta } from '../../lista-unificada'

export default async function Pagina({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  permanentRedirect(urlListaDeCesta(params))
}
