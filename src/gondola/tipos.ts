// Tipos e limites da Lista de Compras Genérica + Comparador Gôndola × Caixa.
// Os limites aqui são espelhados em `supabase/schema.sql` e conferidos por teste de paridade.

export const LIMITES_COMPRA = {
  maxNomeItem: 120,
  maxNomeLista: 40,
  maxListas: 20,
  maxMercadoNome: 100,
  maxMercadoSlug: 60,
  maxIdAnonimo: 80,
  maxItens: 300,
  maxQuantidade: 999,
  maxPreco: 100_000,
  maxTotal: 1_000_000,
} as const

export type ModoPrecoItem = 'unitario' | 'total'

export type UnidadeItem = 'un' | 'kg' | 'L' | 'fardo' | 'pct' | 'cx' | 'g' | 'ml' | 'gf' | 'dz'

export type SetorMercadoId =
  | 'hortifruti'
  | 'acougue'
  | 'padaria'
  | 'frios'
  | 'mercearia'
  | 'bebidas'
  | 'limpeza'
  | 'higiene'
  | 'farmacia'
  | 'pet'
  | 'geral'

export interface ItemListaGenerica {
  id: string
  nome: string
  quantidade: number
  /** Unidade de compra (padrão 'un'). */
  unidade?: UnidadeItem
  /** Setor/corredor do mercado para evitar vai-e-vem (padrão 'geral'). */
  setor?: SetorMercadoId
  pego: boolean
  /** Preço digitado na gôndola (unitário ou total do item, conforme `modoPreco`); null se ainda não preenchido. */
  precoGondola: number | null
  modoPreco: ModoPrecoItem
  /** Referência visual opcional herdada de uma compra anterior ao reusar a lista. */
  precoAnterior?: number | null
  /** Identificador opcional do produto no catálogo Mercavel (preservado no backup). */
  produtoId?: string | null
}

export interface ListaSalva {
  id: string
  nome: string
  criadaEm: string
  /** Última alteração ou seleção da lista (ISO); usada para priorizar "Continuar lista" na home. */
  atualizadaEm?: string
  itens: ItemListaGenerica[]
}

export interface ColecaoListas {
  listaAtivaId: string
  listas: ListaSalva[]
}

export interface ItemConferenciaEntrada {
  id: string
  nome: string
  quantidade: number
  unidade?: UnidadeItem
  setor?: SetorMercadoId
  modoPreco: ModoPrecoItem
  precoGondola: number | null
  divergenteNoCaixa: boolean
  precoCaixa: number | null
}

export interface ItemCompraFechada {
  nomeItem: string
  quantidade: number
  unidade?: UnidadeItem
  setor?: SetorMercadoId
  modoPreco: ModoPrecoItem
  /** Preço efetivo unitário na gôndola (ou null se não informado). */
  precoGondola: number | null
  /** Preço efetivo unitário no caixa (igual ao da gôndola se não houve divergência; null se não informado). */
  precoCaixa: number | null
  /** Subtotal na gôndola considerando quantidade e modoPreco. */
  subtotalGondola: number
  /** Subtotal no caixa considerando quantidade e divergência. */
  subtotalCaixa: number
  divergente: boolean
  /** Diferença total da linha em R$: subtotalCaixa - subtotalGondola (positivo = caixa cobrou mais). */
  divergenciaValor: number
}

export type StatusSyncCompra = 'sincronizada' | 'pendente' | 'local'

export interface CompraFechada {
  /** Identificador idempotente único gerado no aparelho (UUID v4). */
  clientUuid: string
  idAnonimo: string
  mercadoSlug: string | null
  mercadoNome: string
  itens: ItemCompraFechada[]
  totalGondola: number
  /** Total digitado do cupom/caixa, quando a pessoa informou; null caso contrário. */
  totalCaixaInformado: number | null
  /** Total efetivo no caixa (informado no cupom ou soma dos itens com divergências). */
  totalCaixa: number
  divergenciaItens: number
  divergenciaTotal: number
  qtdItens: number
  qtdDivergentes: number
  fechadaEm: string
  statusSync: StatusSyncCompra
}

export interface PayloadItemSupabase {
  nome_item: string
  quantidade: number
  preco_gondola: number | null
  preco_caixa: number | null
  divergente: boolean
  divergencia_valor: number
}

export interface PayloadCompraSupabase {
  p_client_uuid: string
  p_id_anonimo: string
  p_mercado_slug: string | null
  p_mercado_nome: string
  p_total_gondola: number
  p_total_caixa: number | null
  p_divergencia_total: number
  p_qtd_itens: number
  p_qtd_divergentes: number
  p_fechada_em: string
  p_itens: PayloadItemSupabase[]
}
