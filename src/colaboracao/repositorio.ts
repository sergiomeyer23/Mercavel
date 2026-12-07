import { enviosConfirmados } from './confirmacao'
import { avaliarEnvio, pontosDoEnvio } from './regras'
import type { ContextoDeAvaliacao } from './regras'
import type { Envio, NovoEnvio } from './tipos'
import { precosDoProduto } from '../utils'

/**
 * Onde os envios ficam guardados. O servidor (Supabase, ver repositorio-servidor.ts) é o
 * repositório de verdade; o navegador (repositorioLocal) só existe como demonstração local e
 * como fallback de desenvolvimento quando as variáveis do Supabase não estão configuradas.
 */
export interface Repositorio {
  usuarioId(): Promise<string>
  listar(): Promise<Envio[]>
  /** Avalia e grava um envio novo. O que a triagem rejeita nunca é gravado. */
  salvar(novo: NovoEnvio, ctx: ContextoDeAvaliacao): Promise<Envio>
}

const CHAVE_ENVIOS = 'mercavel-envios'
const CHAVE_USUARIO = 'mercavel-usuario'

function lerUsuarioLocal(): string {
  try {
    let id = localStorage.getItem(CHAVE_USUARIO)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(CHAVE_USUARIO, id)
    }
    return id
  } catch {
    return 'anonimo'
  }
}

function lerEnviosLocais(): Envio[] {
  try {
    const dados: unknown = JSON.parse(localStorage.getItem(CHAVE_ENVIOS) ?? '[]')
    // o localStorage pode ter sido mexido à mão: só passa o que tem a forma de um envio
    return Array.isArray(dados) ? dados.filter(pareceEnvio) : []
  } catch {
    return []
  }
}

function gravarEnviosLocais(envios: Envio[]) {
  try {
    localStorage.setItem(CHAVE_ENVIOS, JSON.stringify(envios))
  } catch {
    // armazenamento cheio ou bloqueado: o envio some quando a página fechar
  }
}

export const repositorioLocal: Repositorio = {
  usuarioId: async () => lerUsuarioLocal(),
  listar: async () => lerEnviosLocais(),
  salvar: async (novo, ctx) => {
    const agora = new Date()
    const avaliacao = avaliarEnvio(novo, ctx)
    const envio: Envio = { ...novo, id: crypto.randomUUID(), status: avaliacao.status, motivos: avaliacao.motivos, pontos: 0 }
    const todos = [...lerEnviosLocais(), envio]
    gravarEnviosLocais(aplicarConfirmacoes(todos, agora))
    return lerEnviosLocais().find((e) => e.id === envio.id) ?? envio
  },
}

const STATUS: readonly string[] = ['em_analise', 'confirmado', 'revisao_manual', 'rejeitado']

export function pareceEnvio(valor: unknown): valor is Envio {
  const e = valor as Partial<Envio> | null
  return (
    typeof e === 'object' &&
    e !== null &&
    typeof e.id === 'string' &&
    typeof e.usuarioId === 'string' &&
    typeof e.produtoId === 'string' &&
    typeof e.mercadoId === 'string' &&
    typeof e.preco === 'number' &&
    Number.isFinite(e.preco) &&
    typeof e.criadoEm === 'string' &&
    !Number.isNaN(Date.parse(e.criadoEm)) &&
    typeof e.captura === 'object' &&
    e.captura !== null &&
    typeof e.status === 'string' &&
    STATUS.includes(e.status) &&
    Array.isArray(e.motivos) &&
    typeof e.pontos === 'number'
  )
}

/** Avalia e grava o envio no repositório escolhido (servidor ou navegador). */
export async function enviarPreco(novo: NovoEnvio, repo: Repositorio, ctx: ContextoDeAvaliacao): Promise<Envio> {
  return repo.salvar(novo, ctx)
}

/** Marca como confirmados os envios que duas pessoas diferentes sustentaram e credita os pontos. */
export function aplicarConfirmacoes(envios: Envio[], agora: Date = new Date()): Envio[] {
  const ids = new Set(enviosConfirmados(envios, agora))
  return envios.map((e) => (ids.has(e.id) && e.status !== 'confirmado' ? confirmar(e, envios, agora) : e))
}

export function confirmar(envio: Envio, todos: Envio[], agora: Date = new Date()): Envio {
  const outros = todos.filter((e) => e.id !== envio.id && e.status === 'confirmado')
  const doMercado = outros.filter((e) => e.produtoId === envio.produtoId && e.mercadoId === envio.mercadoId)
  const ultimo = doMercado.map((e) => new Date(e.criadoEm).getTime()).sort((a, b) => b - a)[0]
  const produtoDesatualizado = !ultimo || agora.getTime() - ultimo > 14 * 86_400_000
  const primeiroDoMercado = !outros.some((e) => e.mercadoId === envio.mercadoId)
  return { ...envio, status: 'confirmado', motivos: [], pontos: pontosDoEnvio(envio, { produtoDesatualizado, primeiroDoMercado }) }
}

export const totalDePontos = (envios: Envio[], usuarioId: string) =>
  envios.filter((e) => e.usuarioId === usuarioId && e.status === 'confirmado').reduce((s, e) => s + e.pontos, 0)

// a mediana do produto na base, para a triagem e para a tela de envio
export const mediana = (valores: number[]) => {
  if (valores.length === 0) return null
  const ordenado = [...valores].sort((a, b) => a - b)
  const meio = Math.floor(ordenado.length / 2)
  return ordenado.length % 2 ? ordenado[meio] : (ordenado[meio - 1] + ordenado[meio]) / 2
}

// preço mediano de referência de um produto, a partir dos preços que a base já tem
export function precoDeReferencia(produtoId: string): number | null {
  return mediana(precosDoProduto(produtoId).map((p) => p.price))
}
