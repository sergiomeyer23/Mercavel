import { criarClienteDoServidor } from '../colaboracao/supabase'
import type { RegistroConversa } from './registro-conversa'

const TABELA_CONVERSAS = 'mavi_conversas'
const LIMITE_GRAVACAO_MS = 2000

/** Texto curto do erro. Nunca a linha: o log do servidor viraria outra cópia da conversa. */
export function relatarFalhaDoRegistro(erro: unknown): void {
  const { code, message } = (erro ?? {}) as { code?: string; message?: string }
  console.error(`[mavi] conversa não registrada: ${code ? `${code} ` : ''}${message ?? String(erro)}`)
}

/**
 * Grava o registro e nunca rejeita: perder uma linha do dataset é aceitável,
 * quebrar a conversa não. O limite de tempo existe porque a função da Vercel fica
 * viva (e cobrada) enquanto a gravação não termina.
 */
export async function gravarRegistro(registro: RegistroConversa): Promise<void> {
  const controle = new AbortController()
  const limite = setTimeout(() => controle.abort(), LIMITE_GRAVACAO_MS)
  try {
    const cliente = criarClienteDoServidor()
    if (!cliente) throw new Error('Supabase não configurado (NEXT_PUBLIC_SUPABASE_URL e PUBLISHABLE_KEY)')
    // Sem .select(): a tabela não tem leitura pública, e pedir a linha de volta daria erro de RLS.
    const { error } = await cliente.from(TABELA_CONVERSAS).insert(registro).abortSignal(controle.signal)
    if (error) throw error
  } catch (erro) {
    relatarFalhaDoRegistro(erro)
  } finally {
    clearTimeout(limite)
  }
}
