import type { SupabaseClient } from '@supabase/supabase-js'
import { avaliarEnvio, REGRAS } from './regras'
import type { ContextoDeAvaliacao } from './regras'
import { clienteSupabase, idDoUsuarioAnonimo } from './supabase'
import { pareceEnvio, type Repositorio } from './repositorio'
import type { Envio, NovoEnvio, StatusEnvio } from './tipos'

// Repositório que fala com o Supabase (projeto "mercavel"): a foto vai para o bucket privado
// `etiquetas` e o envio vira uma linha na tabela `envios`. A triagem, o limite diário e os
// pontos rodam em triggers no Postgres (ver supabase/schema.sql); a confirmação automática
// por 2ª pessoa saiu — o preço só vira confirmado na revisão manual. O cliente só faz a
// primeira triagem e manda o status que ela deu (em_analise ou revisao_manual). O que a
// triagem rejeita nem sai do navegador. A coordenada exata nunca sai do celular: o cliente
// calcula só se a foto foi tirada dentro de Cascavel e envia o booleano `em_cascavel`.

// uma linha da tabela `envios`, como o Supabase devolve
interface LinhaEnvio {
  id: string
  usuario_id: string
  produto_id: string
  mercado_id: string
  preco: number
  preco_referencia: number | null
  criado_em: string
  foto_path: string
  captura_em: string
  em_cascavel: boolean | null
  captura_origem: 'camera_app' | 'arquivo'
  nota_cnpj: string | null
  nota_emissao: string | null
  nota_valida: boolean | null
  status: StatusEnvio
  motivos: string[]
  pontos: number
}

export interface PrecoConfirmado {
  mercadoId: string
  preco: number
  criadoEm: string
}

// a política de Storage só deixa cada usuário mexer na própria pasta: o caminho dentro do bucket
// começa com o id do usuário (sem o nome do bucket — ele já é o `etiquetas`).
const caminhoDaFoto = (usuarioId: string, fotoId: string) => `${usuarioId}/${fotoId}.jpg`

// só se a foto foi tirada dentro da caixa de Cascavel (a mesma de regras.ts); null sem localização
function emCascavel(captura: NovoEnvio['captura']): boolean | null {
  if (captura.lat === null || captura.lng === null) return null
  const c = REGRAS.cascavel
  return captura.lat >= c.latMin && captura.lat <= c.latMax && captura.lng >= c.lngMin && captura.lng <= c.lngMax
}

// data URL (data:image/jpeg;base64,...) -> Blob, sem fetch: a foto já passou na triagem, então o formato é válido
function blobDaFoto(foto: string): Blob {
  const partes = foto.match(/^data:(image\/[a-z]+);base64,(.+)$/)
  if (!partes) throw new Error('foto inválida')
  const binario = atob(partes[2])
  const bytes = new Uint8Array(binario.length)
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i)
  return new Blob([bytes], { type: partes[1] })
}

function linhaParaEnvio(linha: LinhaEnvio, foto: string | null): Envio {
  return {
    id: linha.id,
    usuarioId: linha.usuario_id,
    produtoId: linha.produto_id,
    mercadoId: linha.mercado_id,
    preco: Number(linha.preco),
    criadoEm: linha.criado_em,
    foto,
    captura: { feitaEm: linha.captura_em, lat: null, lng: null, origem: linha.captura_origem },
    nota: linha.nota_cnpj
      ? { cnpj: linha.nota_cnpj, emissao: linha.nota_emissao ?? '', chaveValida: linha.nota_valida ?? false }
      : null,
    status: linha.status,
    motivos: linha.motivos ?? [],
    pontos: linha.pontos,
  }
}

async function urlDaFoto(cliente: SupabaseClient, fotoPath: string | null): Promise<string | null> {
  if (!fotoPath) return null
  const { data, error } = await cliente.storage.from('etiquetas').createSignedUrl(fotoPath, 3600)
  if (error || !data?.signedUrl) return null
  return data.signedUrl
}

function mensagemDoErro(error: { message: string } | null): string {
  if (!error) return 'Não consegui enviar. Tente de novo.'
  if (/limite de 30/i.test(error.message)) return 'Você já enviou 30 preços hoje. Tente de novo amanhã.'
  if (/preço inválido|sem foto/i.test(error.message)) return 'Esse envio não passou na triagem. Confira o preço e a foto.'
  return 'Não consegui enviar. Confira a conexão e tente de novo.'
}

export function criarRepositorioServidor(cliente: SupabaseClient): Repositorio {
  const salvar = async (novo: NovoEnvio, ctx: ContextoDeAvaliacao): Promise<Envio> => {
    const avaliacao = avaliarEnvio(novo, ctx)
    const usuarioId = await idDoUsuarioAnonimo()
    const envio: Envio = {
      ...novo,
      id: crypto.randomUUID(),
      usuarioId,
      status: avaliacao.status,
      motivos: avaliacao.motivos,
      pontos: 0,
    }
    // o que a triagem rejeita nem sai do navegador
    if (avaliacao.status === 'rejeitado' || !novo.foto) return envio

    const fotoPath = caminhoDaFoto(usuarioId, crypto.randomUUID())
    const { error: erroUpload } = await cliente.storage
      .from('etiquetas')
      .upload(fotoPath, blobDaFoto(novo.foto), { contentType: 'image/jpeg', upsert: false })
    if (erroUpload) throw new Error('Não consegui enviar a foto. Confira a conexão e tente de novo.')

    const { data, error } = await cliente
      .from('envios')
      .insert({
        usuario_id: usuarioId,
        produto_id: novo.produtoId,
        mercado_id: novo.mercadoId,
        preco: novo.preco,
        preco_referencia: ctx.precoDeReferencia,
        foto_path: fotoPath,
        captura_em: novo.captura.feitaEm,
        em_cascavel: emCascavel(novo.captura),
        captura_origem: novo.captura.origem,
        nota_cnpj: novo.nota?.cnpj ?? null,
        nota_emissao: novo.nota?.emissao ?? null,
        nota_valida: novo.nota?.chaveValida ?? null,
        status: avaliacao.status,
        motivos: avaliacao.motivos,
        pontos: 0,
      })
      .select()
      .single()
    if (error || !data) {
      // o insert falhou e a foto já subiu: apaga para não deixar órfã no bucket
      await cliente.storage.from('etiquetas').remove([fotoPath])
      throw new Error(mensagemDoErro(error))
    }
    // o trigger pode ter mudado o status (em_analise -> revisao_manual); a linha devolvida já vem com o valor final
    return linhaParaEnvio(data as LinhaEnvio, null)
  }

  const listar = async (): Promise<Envio[]> => {
    const { data, error } = await cliente.from('envios').select('*').order('criado_em', { ascending: false })
    if (error || !data) throw new Error('Não consegui carregar seus envios. Confira a conexão.')
    const envios = await Promise.all(
      (data as LinhaEnvio[]).map(async (linha) => linhaParaEnvio(linha, await urlDaFoto(cliente, linha.foto_path))),
    )
    return envios.filter(pareceEnvio)
  }

  return {
    usuarioId: () => idDoUsuarioAnonimo(),
    listar,
    salvar,
  }
}

/**
 * Preços confirmados da comunidade para um produto (view pública `precos_confirmados`).
 * Sem backend ou se a leitura falhar, devolve vazio: a página do produto não pode quebrar por isso.
 */
export async function precosConfirmadosDoProduto(produtoId: string): Promise<PrecoConfirmado[]> {
  const cliente = clienteSupabase()
  if (!cliente) return []
  const { data, error } = await cliente
    .from('precos_confirmados')
    .select('mercado_id, preco, criado_em')
    .eq('produto_id', produtoId)
    .order('criado_em', { ascending: false })
  if (error || !data) return []
  return (data as { mercado_id: string; preco: number; criado_em: string }[]).map((linha) => ({
    mercadoId: linha.mercado_id,
    preco: Number(linha.preco),
    criadoEm: linha.criado_em,
  }))
}
