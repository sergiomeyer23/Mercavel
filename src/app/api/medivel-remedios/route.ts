import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { buscarRemedios } from '../../../remedios'
import { remediosNoServidor } from '../../../remedios-servidor'

// busca pra montar a lista de "Meus remédios": produtos agrupados por código de barras, com o preço em cada rede
export async function GET(requisicao: NextRequest) {
  const termo = (requisicao.nextUrl.searchParams.get('q') ?? '').slice(0, 80)
  const itens = termo.trim().length < 3 ? [] : buscarRemedios(await remediosNoServidor(), termo)
  return NextResponse.json({ itens }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } })
}
