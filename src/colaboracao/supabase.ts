import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Projeto Supabase do Mercavel (colaboração — envio de preço de gôndola).
// As duas variáveis abaixo são públicas por desenho: vão no bundle do cliente.
// Nunca coloque a secret key (service_role) aqui nem em nenhum arquivo do repo.
const URL_DO_PROJETO = process.env.NEXT_PUBLIC_SUPABASE_URL
const CHAVE_PUBLICAVEL = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

/** Tem backend configurado (as duas variáveis existem). Sem isso, a colaboração roda no modo demonstração local. */
export function supabaseAtivo(): boolean {
  return Boolean(URL_DO_PROJETO && CHAVE_PUBLICAVEL)
}

let cliente: SupabaseClient | null = null

/** Cliente Supabase (criado uma vez, sob demanda). Null quando não há backend configurado. */
export function clienteSupabase(): SupabaseClient | null {
  if (!supabaseAtivo()) return null
  cliente ??= createClient(URL_DO_PROJETO as string, CHAVE_PUBLICAVEL as string)
  return cliente
}

/**
 * Cliente para rotas do servidor: mesmas variáveis públicas, sem guardar nem renovar sessão.
 * Entra sempre como `anon`, então só faz o que o RLS libera para qualquer visitante.
 */
export function criarClienteDoServidor(): SupabaseClient | null {
  if (!supabaseAtivo()) return null
  return createClient(URL_DO_PROJETO as string, CHAVE_PUBLICAVEL as string, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

let sessaoEmAndamento: Promise<string> | null = null

/**
 * Garante um usuário anônimo e devolve o id dele (o mesmo que vira `usuario_id` no banco).
 * A sessão fica guardada no navegador, então o mesmo usuário continua sendo o mesmo nos próximos acessos.
 * Se o login anônimo não estiver ativado no projeto, rejeita com uma mensagem para mostrar na tela.
 */
export async function idDoUsuarioAnonimo(): Promise<string> {
  const c = clienteSupabase()
  if (!c) throw new Error('Supabase não configurado')
  if (!sessaoEmAndamento) {
    sessaoEmAndamento = (async () => {
      const { data } = await c.auth.getSession()
      if (data.session?.user?.id) return data.session.user.id
      const { data: login, error } = await c.auth.signInAnonymously()
      if (error || !login.user?.id) {
        throw new Error('Não consegui entrar anonimamente. Confira se o login anônimo está ativado no Supabase.')
      }
      return login.user.id
    })().catch((erro: unknown) => {
      sessaoEmAndamento = null
      throw erro
    })
  }
  return sessaoEmAndamento
}
