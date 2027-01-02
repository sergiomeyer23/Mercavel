// Utilitários puros da experiência unificada de Lista de Compras (/lista).
// Não importa ./data nem bases de preços para manter / e /lista 100% leves e estáticas.

export type AbaDaLista = 'mercado' | 'comparar'

export type EntradaSearchParams =
  | URLSearchParams
  | Record<string, string | string[] | undefined>
  | string
  | null
  | undefined

/**
 * Monta o destino da busca individual para comparar um item da lista livre nos 7 mercados.
 * Retorna string vazia se o nome estiver em branco.
 */
export function urlCompararItem(nome: string): string {
  const limpo = nome.trim()
  if (!limpo) return ''
  return `/busca?q=${encodeURIComponent(limpo)}`
}

/**
 * Converte acessos legados em `/cesta` (com ou sem query string de compartilhamento)
 * para `/lista` já aberta na aba "Comparar nos mercados", preservando 100% dos parâmetros.
 */
export function urlListaDeCesta(entrada?: EntradaSearchParams): string {
  const params = new URLSearchParams()

  if (entrada instanceof URLSearchParams) {
    entrada.forEach((valor, chave) => params.append(chave, valor))
  } else if (typeof entrada === 'string') {
    const semInterrogacao = entrada.startsWith('?') ? entrada.slice(1) : entrada
    new URLSearchParams(semInterrogacao).forEach((valor, chave) => params.append(chave, valor))
  } else if (entrada && typeof entrada === 'object') {
    for (const [chave, valor] of Object.entries(entrada)) {
      if (Array.isArray(valor)) {
        for (const item of valor) params.append(chave, item)
      } else if (typeof valor === 'string') {
        params.append(chave, valor)
      }
    }
  }

  params.set('aba', 'comparar')
  params.delete('modo')
  return `/lista?${params.toString()}`
}

/**
 * Lê o parâmetro de lista compartilhada da URL (`?c=...` histórico ou `?i=...`).
 */
export function parametroListaCompartilhada(params: URLSearchParams): string | null {
  return params.get('c') ?? params.get('i')
}

/**
 * Decide qual aba abrir em `/lista`:
 * - "comparar" quando há `?aba=comparar`, `?modo=comparar` ou lista compartilhada (`?c=` / `?i=`);
 * - "mercado" por padrão (abre instantâneo, sem baixar a base de preços).
 */
export function abaInicialDaLista(params: URLSearchParams): AbaDaLista {
  if (
    params.get('aba') === 'comparar' ||
    params.get('modo') === 'comparar' ||
    params.has('c') ||
    params.has('i')
  ) {
    return 'comparar'
  }
  return 'mercado'
}

/** N é sempre o número de pendentes da lista atual (gondola/lista-atual). */
export function rotuloBotaoListaTopo(pendentes: number): string {
  return pendentes > 0 ? `Lista · ${pendentes}` : 'Lista'
}

/** O contador é da lista do mercado, então o botão do topo sempre abre ela. */
export const HREF_BOTAO_LISTA_TOPO = '/lista'
export const HREF_COMPARAR_LISTA = '/lista?aba=comparar'

export function rotuloAbaComparar(qtdItens: number): string {
  return qtdItens > 0 ? `Comparar nos mercados (${qtdItens})` : 'Comparar nos mercados'
}
