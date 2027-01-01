import { linhasDoAlvo } from './alvo-da-lista'
import { MAVI_LIMITES, type ContextoMavi, type EstadoMavi, type LinhaMavi } from './contratos'
import type { ReferenciaItem } from './plano-acoes'

// Memória da sessão. Viaja dentro do estado, que o cliente guarda e devolve; o
// servidor não lembra de ninguém. Nome de pessoa nunca entra aqui.

/**
 * A rota recusa corpo acima de 64 KB. Dez cópias de uma lista cheia passariam disso e
 * a conversa inteira pararia de funcionar: a pilha perde os passos mais antigos antes.
 */
const TETO_DA_LISTA_COM_PILHA_BYTES = 44 * 1024

export const CONTEXTO_PADRAO: Readonly<ContextoMavi> = {
  ultimaLinhaId: null,
  ultimoTermoMencionado: null,
  orcamentoCentavos: null,
  ocasiaoPendente: null,
  propostaPendente: null,
  genericoPendente: null,
  desfazer: [],
}

export type ReferenciaResolvida = LinhaMavi | { ambigua: true } | null

export function contextoDoEstado(estado: EstadoMavi): ContextoMavi {
  return estado.contexto ?? { ...CONTEXTO_PADRAO, desfazer: [] }
}

export function comContexto(estado: EstadoMavi, contexto: ContextoMavi): EstadoMavi {
  return { ...estado, contexto }
}

/** Fecha a ocasião, a proposta e a pergunta de genérico em aberto: resposta depois disso não monta mais nada. */
export function semPendencias(estado: EstadoMavi): EstadoMavi {
  if (!estado.contexto) return estado
  return comContexto(estado, {
    ...estado.contexto,
    ocasiaoPendente: null,
    propostaPendente: null,
    genericoPendente: null,
  })
}

export const naoEntendidosSeguidos = (estado: EstadoMavi): number =>
  estado.contexto?.naoEntendidosSeguidos ?? 0

/** Zero sai do contexto em vez de ficar gravado: conversa normal não carrega o campo. */
export function comNaoEntendidos(estado: EstadoMavi, seguidos: number): EstadoMavi {
  if (seguidos === 0 && !naoEntendidosSeguidos(estado)) return estado
  const contexto = { ...contextoDoEstado(estado) }
  if (seguidos === 0) delete contexto.naoEntendidosSeguidos
  else contexto.naoEntendidosSeguidos = Math.min(seguidos, MAVI_LIMITES.naoEntendidosSeguidos)
  return comContexto(estado, contexto)
}

export function mesmasLinhas(a: EstadoMavi, b: EstadoMavi): boolean {
  return JSON.stringify(a.linhas) === JSON.stringify(b.linhas)
}

function linhaUnica(linhas: LinhaMavi[]): ReferenciaResolvida {
  if (linhas.length > 1) return { ambigua: true }
  return linhas[0] ?? null
}

export function resolverReferencia(estado: EstadoMavi, referencia: ReferenciaItem): ReferenciaResolvida {
  if (referencia.tipo === 'termo') return linhaUnica(linhasDoAlvo(estado, referencia.termo))
  const { ultimaLinhaId, ultimoTermoMencionado } = contextoDoEstado(estado)
  if (referencia.tipo === 'mencionado') return linhaUnica(linhasDoAlvo(estado, ultimoTermoMencionado))
  return (
    estado.linhas.find((linha) => linha.pedido.linhaId === ultimaLinhaId) ?? estado.linhas.at(-1) ?? null
  )
}

const bytesDe = (valor: unknown): number => new TextEncoder().encode(JSON.stringify(valor)).byteLength

function podarPilha(pilha: ContextoMavi['desfazer'], linhas: LinhaMavi[]): ContextoMavi['desfazer'] {
  let podada = pilha.slice(-MAVI_LIMITES.passosParaDesfazer)
  while (podada.length > 0 && bytesDe(podada) + bytesDe(linhas) > TETO_DA_LISTA_COM_PILHA_BYTES) {
    podada = podada.slice(1)
  }
  return podada
}

/** Vale para frase e clique: o que interessa ao desfazer é o que aconteceu com a lista. */
export function rotuloDaMutacao({ linhas: antes }: EstadoMavi, { linhas: depois }: EstadoMavi): string {
  if (depois.length > antes.length) return 'adicionei itens'
  if (depois.length === 0 && antes.length > 1) return 'limpei a lista'
  return depois.length < antes.length ? 'removi um item' : 'ajustei sua lista'
}

export function atualizarContextoAposMutacao(
  antes: EstadoMavi,
  depois: EstadoMavi,
  rotulo: string,
): EstadoMavi {
  if (mesmasLinhas(antes, depois)) return depois
  const contexto = contextoDoEstado(depois)
  return comContexto(depois, {
    ...contexto,
    ultimaLinhaId: depois.linhas.at(-1)?.pedido.linhaId ?? null,
    desfazer: podarPilha([...contexto.desfazer, { rotulo, linhas: antes.linhas }], depois.linhas),
  })
}

/** Volta a lista ao passo anterior; null quando não há o que desfazer. */
export function aplicarDesfazer(estado: EstadoMavi): EstadoMavi | null {
  const contexto = contextoDoEstado(estado)
  const passo = contexto.desfazer.at(-1)
  if (!passo) return null
  return comContexto(
    { ...estado, linhas: passo.linhas },
    {
      ...contexto,
      ultimaLinhaId: passo.linhas.at(-1)?.pedido.linhaId ?? null,
      desfazer: contexto.desfazer.slice(0, -1),
    },
  )
}
