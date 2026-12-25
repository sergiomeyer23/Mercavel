import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { metadadosDoProduto } from '../../../seo'
import {
  menorPrecoNoServidor,
  precosDoProdutoNoServidor,
  produtoNoServidor,
  produtosDoServidor,
  relacionadosNoServidor,
} from '../../../servidor'
import Produto from '../../../telas/Produto'

// uma página estática por produto da base, gerada no build. Os dados vêm dos JSONs do repositório:
// eles só mudam com um novo deploy, e é o deploy automático da Vercel a cada push na main (o commit
// diário da coleta) que traz os preços novos. A revalidação de 1 dia é só uma rede de segurança.
export const revalidate = 86400
// id que não estava no build (link antigo de produto que mudou de nome) ainda é atendido na hora
export const dynamicParams = true

type Props = { params: Promise<{ id: string }> }

export function generateStaticParams() {
  return produtosDoServidor.map((p) => ({ id: p.id }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const produto = produtoNoServidor(decodeURIComponent(id))
  if (!produto) return { title: 'Página não encontrada - Mercavel' }
  const { title, description } = metadadosDoProduto(produto.name, menorPrecoNoServidor(produto.id))
  return {
    title,
    description,
    alternates: { canonical: `/produto/${produto.id}` },
    openGraph: { title, description, type: 'website', locale: 'pt_BR' },
  }
}

export default async function PaginaDoProduto({ params }: Props) {
  const { id } = await params
  const pedido = decodeURIComponent(id)
  const produto = produtoNoServidor(pedido)
  if (!produto) notFound()
  // link antigo, de antes do nome mudar no mercado: leva pro endereço atual
  if (produto.id !== pedido) permanentRedirect(`/produto/${produto.id}`)
  return (
    <Produto
      produtoInicial={produto}
      precosIniciais={precosDoProdutoNoServidor(produto.id)}
      relacionadosIniciais={relacionadosNoServidor(produto)}
    />
  )
}
