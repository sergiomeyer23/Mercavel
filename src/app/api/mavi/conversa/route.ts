import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { baseMaviNoServidor } from '../../../../mavi/base-servidor'
import { pedidoConversaSchema } from '../../../../mavi/contratos'
import { processarConversa } from '../../../../mavi/conversa'

// Endpoint determinístico da Mavi (Fases 0 e 1). Sem LLM nesta fase: router de
// regras, matching e total rodam no servidor sobre a base JSON versionada.
// Kill switch: MAVI_ATIVA=0 devolve modo manual sem apagar a lista do cliente.

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CORPO_MAX_BYTES = 64 * 1024
const SEM_CACHE = { 'Cache-Control': 'no-store' }

function maviAtiva(): boolean {
  return process.env.MAVI_ATIVA !== '0'
}

export async function GET() {
  return NextResponse.json(
    { ativa: maviAtiva(), modo: 'deterministico', versaoBase: baseMaviNoServidor().versao },
    { headers: SEM_CACHE },
  )
}

export async function POST(requisicao: NextRequest) {
  const tipoConteudo = requisicao.headers.get('content-type') ?? ''
  if (!tipoConteudo.toLowerCase().includes('application/json')) {
    return NextResponse.json({ erro: 'content_type_invalido' }, { status: 400, headers: SEM_CACHE })
  }

  const origem = requisicao.headers.get('origin')
  if (origem) {
    try {
      if (new URL(origem).host !== requisicao.nextUrl.host) {
        return NextResponse.json({ erro: 'origem_invalida' }, { status: 403, headers: SEM_CACHE })
      }
    } catch {
      return NextResponse.json({ erro: 'origem_invalida' }, { status: 403, headers: SEM_CACHE })
    }
  }

  const corpo = await requisicao.text()
  if (new TextEncoder().encode(corpo).byteLength > CORPO_MAX_BYTES) {
    return NextResponse.json({ erro: 'corpo_grande_demais' }, { status: 413, headers: SEM_CACHE })
  }

  let json: unknown
  try {
    json = JSON.parse(corpo)
  } catch {
    return NextResponse.json({ erro: 'json_invalido' }, { status: 400, headers: SEM_CACHE })
  }

  const pedido = pedidoConversaSchema.safeParse(json)
  if (!pedido.success) {
    return NextResponse.json({ erro: 'pedido_invalido' }, { status: 400, headers: SEM_CACHE })
  }

  try {
    const resposta = processarConversa(baseMaviNoServidor(), pedido.data, { ativa: maviAtiva() })
    return NextResponse.json(resposta, { headers: SEM_CACHE })
  } catch {
    return NextResponse.json({ erro: 'base_indisponivel' }, { status: 503, headers: SEM_CACHE })
  }
}
