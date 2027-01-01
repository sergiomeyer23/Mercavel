import { after, NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { baseMaviNoServidor } from '../../../../mavi/base-servidor'
import { pedidoConversaSchema } from '../../../../mavi/contratos'
import type { PedidoConversa, RespostaConversa } from '../../../../mavi/contratos'
import { processarConversaAsync } from '../../../../mavi/conversa'
import { criarDedupadorRegistro } from '../../../../mavi/dedupe-registro'
import { filtrarRegistroParaGravacao } from '../../../../mavi/filtro-registro'
import { gravarRegistro, relatarFalhaDoRegistro } from '../../../../mavi/gravacao-conversa'
import { criarRastro, type RastroConversa } from '../../../../mavi/rastro-conversa'
import { montarRegistro } from '../../../../mavi/registro-conversa'

// Endpoint da Mavi. Regras, matching e total rodam no servidor sobre a base JSON
// versionada. O modelo só entra com GROQ_API_KEY e quando as regras não entendem.
// Kill switch: MAVI_ATIVA=0 devolve modo manual sem apagar a lista do cliente.

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const CORPO_MAX_BYTES = 64 * 1024
const SEM_CACHE = { 'Cache-Control': 'no-store' }
const dedupadorRegistro = criarDedupadorRegistro()

function maviAtiva(): boolean {
  return process.env.MAVI_ATIVA !== '0'
}

// `after` roda depois que a resposta saiu: a pessoa não espera o Supabase, e a
// Vercel mantém a função viva até a gravação acabar (uma promessa solta seria
// cortada junto com a função). O teto de tempo está em gravacao-conversa.ts.
function agendarRegistro(pedido: PedidoConversa, resposta: RespostaConversa, rastro: RastroConversa): void {
  try {
    const registro = montarRegistro(pedido, resposta, rastro)
    if (!registro || !dedupadorRegistro.deveGravar(registro, Date.now())) return
    // Filtro por último, sobre a cópia gravada: mascara dado pessoal (a linha
    // nasce 'filtrada' no banco) e descarta lixo estrutural/spam sem gravar.
    const filtrado = filtrarRegistroParaGravacao(registro)
    if (filtrado.acao === 'descartar') return
    after(() => gravarRegistro(filtrado.registro))
  } catch (erro) {
    relatarFalhaDoRegistro(erro)
  }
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
    const rastro = criarRastro()
    const resposta = await processarConversaAsync(baseMaviNoServidor(), pedido.data, {
      ativa: maviAtiva(),
      rastro,
    })
    agendarRegistro(pedido.data, resposta, rastro)
    return NextResponse.json(resposta, { headers: SEM_CACHE })
  } catch {
    return NextResponse.json({ erro: 'base_indisponivel' }, { status: 503, headers: SEM_CACHE })
  }
}
