import { z } from 'zod'

// Contratos da Mavi (Fase 0). O cliente guarda o estado estruturado, mas nunca
// é fonte de preço: toda resposta recalcula produto, oferta e total no servidor.

export const MAVI_LIMITES = {
  mensagemCaracteres: 1000,
  itensPorMensagem: 30,
  linhasNaLista: 60,
  quantidadePorComando: 99,
  opcoesPorItem: 5,
  passosParaDesfazer: 10,
  naoEntendidosSeguidos: 99,
} as const

export type IdLinha = string

// prettier-ignore
const UNIDADES_COMPRA = ['un', 'kg', 'g', 'l', 'ml', 'duzia', 'bandeja', 'pacote', 'fardo', 'caixa'] as const
export type UnidadeCompra = (typeof UNIDADES_COMPRA)[number]

export interface TamanhoEmbalagem {
  valor: number
  unidade: 'g' | 'kg' | 'ml' | 'l' | 'un'
}

export interface ItemPedido {
  linhaId: IdLinha
  textoOriginal: string
  termo: string
  quantidadeCompra: number
  unidadeCompra: UnidadeCompra
  marca: string | null
  tamanhoEmbalagem: TamanhoEmbalagem | null
  restricoes: string[]
  origem: 'regra' | 'llm' | 'manual' | 'clique'
}

export interface OpcaoItem {
  produtoId: string
  rotulo: string
  marca: string
  tamanhoRotulo: string
  menorPrecoCentavos: number | null
  mercadoMenorPreco: string | null
  fonteMenorPreco: string | null
  coletadoEm: string | null
  motivo: 'padrao_barato' | 'marca_pedida' | 'tamanho_pedido' | 'alternativa'
}

export type EstadoItemMavi =
  | { tipo: 'resolvido'; produtoId: string; generico: boolean; padraoEscolhido: boolean }
  | { tipo: 'ambiguo'; opcoes: OpcaoItem[] }
  | {
      tipo: 'nao_encontrado'
      motivo: 'sem_candidato' | 'marca_ausente' | 'sem_estoque' | 'saiu_da_base'
      opcoes: OpcaoItem[]
    }
  | { tipo: 'por_kg'; corteId: string | null; rotulo: string }
  /** Produto real (produtos-canonicos.ts) que a coleta não tem: fica na lista, fora do total. */
  | { tipo: 'sem_preco'; nome: string; variante: string | null; categoria: CategoriaCanonica }

export const CATEGORIAS_CANONICAS = [
  'hortifruti',
  'acougue',
  'peixaria',
  'frios',
  'mercearia',
  'padaria',
  'congelados',
  'bebidas',
  'limpeza',
  'higiene',
  'pet',
  'utilidades',
] as const
export type CategoriaCanonica = (typeof CATEGORIAS_CANONICAS)[number]

export interface LinhaMavi {
  pedido: ItemPedido
  estado: EstadoItemMavi
}

export interface EstadoMavi {
  versao: 1
  revisao: number
  versaoBase: string | null
  linhas: LinhaMavi[]
  preferencias: { mercadosClube: string[] }
  atualizadoEm: string
  /** Ausente em estado antigo ou sessão nova: vale o padrão de contexto.ts. */
  contexto?: ContextoMavi
}

/** Memória da sessão, para referência, desfazer e pergunta em aberto. Nunca guarda dado pessoal. */
export interface ContextoMavi {
  ultimaLinhaId: IdLinha | null
  ultimoTermoMencionado: string | null
  orcamentoCentavos: number | null
  ocasiaoPendente: { ocasiao: string; pessoas: number | null } | null
  propostaPendente: { rotulos: string[]; itens: ItemParser[] } | null
  /** Pergunta de genérico de carne em aberto ("frango" → inteiro, peito ou coxa?). */
  genericoPendente: {
    generico: 'frango' | 'carne' | 'bife'
    quantidadeCompra: number
    unidadeCompra: UnidadeCompra
  } | null
  desfazer: { rotulo: string; linhas: LinhaMavi[] }[]
  /** Mensagens seguidas sem entendimento. Ausente vale zero, como no estado de versão anterior. */
  naoEntendidosSeguidos?: number
}

export type OperacaoEditarLista =
  | { tipo: 'remover'; linhaId: IdLinha }
  | { tipo: 'trocar'; linhaId: IdLinha; produtoId: string }
  | { tipo: 'mudar_quantidade'; linhaId: IdLinha; quantidade: number }
  | { tipo: 'limpar' }

export interface PedidoConversa {
  versao: 1
  idMensagem: string
  /** UUID aleatório do navegador (sessao-anonima.ts); ausente não impede a conversa. */
  sessaoId?: string
  acao: 'mensagem' | 'recalcular' | 'escolher_opcao' | 'editar_lista'
  mensagem: string | null
  estado: EstadoMavi
  escolha?: { linhaId: IdLinha; produtoId: string }
  operacao?: OperacaoEditarLista
}

export interface OfertaCard {
  produtoId: string
  produtoNome: string
  marca: string
  tamanhoRotulo: string
  mercadoId: string
  mercadoNome: string
  precoCentavos: number
  precoClubeCentavos: number | null
  clubeNome: string | null
  fonte: string
  fonteUrl: string | null
  coletadoEm: string
  coletaAntiga: boolean
  disponivel: boolean
}

export interface ProdutoCard {
  produtoId: string
  nome: string
  marca: string
  tamanhoRotulo: string
  generico: boolean
}

export interface LinhaCard {
  linhaId: IdLinha
  textoOriginal: string
  rotulo: string
  quantidadeCompra: number
  unidadeCompra: UnidadeCompra
  estado: EstadoItemMavi['tipo']
  produtoId: string | null
  padraoEscolhido: boolean
  opcoes: OpcaoItem[]
  menorOferta: OfertaCard | null
  ofertasPorKg: OfertaPorKgCard[]
  entraNoTotal: boolean
  motivoForaDoTotal: string | null
  /** Só no item sem preço, que não tem produto do catálogo de onde tirar o setor. */
  categoria?: CategoriaCanonica
}

export interface OfertaPorKgCard {
  mercadoId: string
  mercadoNome: string
  precoKgCentavos: number
  subtotalCentavos: number
  fonte: string
  fonteUrl: string | null
  coletadoEm: string
  coletaAntiga: boolean
}

export interface TotalMercadoCard {
  mercadoId: string
  mercadoNome: string
  totalCentavos: number
  itensComPreco: number
  totalItens: number
  completo: boolean
  faltantes: { linhaId: IdLinha; rotulo: string }[]
  dataMaisAntiga: string | null
  coletaAntiga: boolean
  usaClube: boolean
}

export interface DivisaoCard {
  compras: {
    mercadoId: string
    mercadoNome: string
    totalCentavos: number
    linhas: { linhaId: IdLinha; produtoId: string; quantidade: number; precoCentavos: number }[]
  }[]
  totalCentavos: number
  mercadoUnicoId: string
  mercadoUnicoNome: string
  mercadoUnicoTotalCentavos: number
  economiaCentavos: number
  economiaPct: number
  dataMaisAntiga: string | null
}

export interface DiferencaCard {
  produtoId: string
  nome: string
  marca: string
  tamanhoRotulo: string
  menor: OfertaCard
  maior: OfertaCard
  diferencaCentavos: number
}

export type CardMavi =
  | { tipo: 'lista'; linhas: LinhaCard[] }
  | { tipo: 'opcoes_item'; linhaId: IdLinha; opcoes: OpcaoItem[] }
  | { tipo: 'produto'; produto: ProdutoCard; ofertas: OfertaCard[] }
  | {
      tipo: 'totais'
      completos: TotalMercadoCard[]
      incompletos: TotalMercadoCard[]
      divisao: DivisaoCard | null
    }
  | { tipo: 'maiores_diferencas'; itens: DiferencaCard[] }
  | { tipo: 'faq'; perguntaId: FaqId; texto: string; links: { rotulo: string; href: string }[] }
  | { tipo: 'modo_manual'; motivo: 'quota' | 'provedor' | 'desligado' | 'erro_recuperavel' }

export type ExpressaoMavi =
  'lista-montada' | 'pensando' | 'qual-voce-quer' | 'achou-economia' | 'lista-vazia' | 'modo-manual'

/** Pedido que não casou com nada do Mercavel: volta na resposta e fica fora da lista. */
export interface ItemNaoEncontrado {
  termo: string
  alternativas: string[]
}

/** O mesmo item com o motivo do portão: uso interno do servidor, não sai na resposta. */
export interface ItemBarrado extends ItemNaoEncontrado {
  motivo: Extract<EstadoItemMavi, { tipo: 'nao_encontrado' }>['motivo']
}

export interface RespostaConversa {
  versao: 1
  idMensagem: string
  estado: EstadoMavi
  itensNaoEncontrados: ItemNaoEncontrado[]
  texto: string
  cards: CardMavi[]
  modo: 'deterministico' | 'llm' | 'manual'
  expressao: ExpressaoMavi
  versaoBase: string
  avisos: string[]
}

const ACOES_PARSER = [
  'montar_lista',
  'adicionar',
  'remover',
  'trocar',
  'mudar_quantidade',
  'buscar_produto',
  'comparar_produto',
  'comparar_total',
  'maiores_diferencas',
  'combustivel',
  'faq',
  'fora_escopo',
  'conversa',
  'nao_entendi',
] as const
export type AcaoParser = (typeof ACOES_PARSER)[number]

export interface ItemParser {
  termo: string
  textoOriginal?: string
  quantidadeCompra: number
  unidadeCompra: UnidadeCompra
  marca: string | null
  tamanhoEmbalagem: TamanhoEmbalagem | null
  restricoes: string[]
  confianca: number
}

export interface SaidaParser {
  acao: AcaoParser
  itens: ItemParser[]
  alvoLinhaId: IdLinha | null
  alvoTermo: string | null
  novaQuantidade: number | null
  /** Unidade pedida junto da nova quantidade ("muda pra 3 kg"); null mantém a da linha. */
  novaUnidade?: UnidadeCompra | null
  faqId: FaqId | null
  /** Itens que a pessoa disse não querer; a conversa avisa em vez de ignorar. */
  termosNegados?: string[]
  confianca: number
  cobertura: number
}

export const FAQ_IDS = [
  'como_funciona',
  'fonte_precos',
  'data_coleta',
  'mercados',
  'clube',
  'entrega',
  'privacidade',
  'cadastro',
] as const
export type FaqId = (typeof FAQ_IDS)[number]

export const unidadeCompraSchema = z.enum(UNIDADES_COMPRA)

const tamanhoSchema = z
  .object({
    valor: z.number().positive().max(100000),
    unidade: z.enum(['g', 'kg', 'ml', 'l', 'un']),
  })
  .strict()

const itemPedidoSchema = z
  .object({
    linhaId: z.string().min(1).max(80),
    textoOriginal: z.string().max(200),
    termo: z.string().min(1).max(120),
    quantidadeCompra: z.number().positive().max(999),
    unidadeCompra: unidadeCompraSchema,
    marca: z.string().max(80).nullable(),
    tamanhoEmbalagem: tamanhoSchema.nullable(),
    restricoes: z.array(z.string().max(40)).max(12),
    origem: z.enum(['regra', 'llm', 'manual', 'clique']),
  })
  .strict()

const opcaoItemSchema = z
  .object({
    produtoId: z.string().min(1).max(240),
    rotulo: z.string().max(240),
    marca: z.string().max(120),
    tamanhoRotulo: z.string().max(40),
    menorPrecoCentavos: z.number().int().nonnegative().nullable(),
    mercadoMenorPreco: z.string().max(120).nullable(),
    fonteMenorPreco: z.string().max(160).nullable(),
    coletadoEm: z.string().max(40).nullable(),
    motivo: z.enum(['padrao_barato', 'marca_pedida', 'tamanho_pedido', 'alternativa']),
  })
  .strict()

const estadoItemSchema = z.discriminatedUnion('tipo', [
  z
    .object({
      tipo: z.literal('sem_preco'),
      nome: z.string().min(1).max(80),
      variante: z.string().max(80).nullable(),
      categoria: z.enum(CATEGORIAS_CANONICAS),
    })
    .strict(),
  z
    .object({
      tipo: z.literal('resolvido'),
      produtoId: z.string().min(1).max(240),
      generico: z.boolean(),
      padraoEscolhido: z.boolean(),
    })
    .strict(),
  z.object({ tipo: z.literal('ambiguo'), opcoes: z.array(opcaoItemSchema).max(5) }).strict(),
  z
    .object({
      tipo: z.literal('nao_encontrado'),
      motivo: z.enum(['sem_candidato', 'marca_ausente', 'sem_estoque', 'saiu_da_base']),
      opcoes: z.array(opcaoItemSchema).max(5),
    })
    .strict(),
  z
    .object({
      tipo: z.literal('por_kg'),
      corteId: z.string().max(160).nullable(),
      rotulo: z.string().max(160),
    })
    .strict(),
])

export const linhaMaviSchema = z.object({ pedido: itemPedidoSchema, estado: estadoItemSchema }).strict()
const linhasSchema = z.array(linhaMaviSchema).max(MAVI_LIMITES.linhasNaLista)

const itemParserSchema = z
  .object({
    termo: z.string().min(1).max(120),
    textoOriginal: z.string().max(200).optional(),
    quantidadeCompra: z.number().positive().max(MAVI_LIMITES.quantidadePorComando),
    unidadeCompra: unidadeCompraSchema,
    marca: z.string().max(80).nullable(),
    tamanhoEmbalagem: tamanhoSchema.nullable(),
    restricoes: z.array(z.string().max(40)).max(12),
    confianca: z.number().min(0).max(1),
  })
  .strict()

/** Item de plano ou proposta: o teto é o da linha (999), e só o termo é obrigatório para o modelo. */
export const itemDoPlanoSchema = itemParserSchema.extend({
  quantidadeCompra: z.number().positive().max(999).default(1),
  unidadeCompra: unidadeCompraSchema.default('un'),
  marca: z.string().max(80).nullable().default(null),
  tamanhoEmbalagem: tamanhoSchema.nullable().default(null),
  restricoes: z.array(z.string().max(40)).max(12).default([]),
  confianca: z.number().min(0).max(1).default(0.9),
})
export const itensDoPlanoSchema = z.array(itemDoPlanoSchema).min(1).max(MAVI_LIMITES.itensPorMensagem)

export const contextoMaviSchema = z
  .object({
    ultimaLinhaId: z.string().max(80).nullable(),
    ultimoTermoMencionado: z.string().max(120).nullable(),
    orcamentoCentavos: z.number().int().positive().max(100_000_000).nullable(),
    ocasiaoPendente: z
      .object({ ocasiao: z.string().min(1).max(40), pessoas: z.number().int().positive().max(999).nullable() })
      .strict()
      .nullable(),
    propostaPendente: z
      .object({ rotulos: z.array(z.string().max(240)).max(30), itens: itensDoPlanoSchema })
      .strict()
      .nullable(),
    genericoPendente: z
      .object({
        generico: z.enum(['frango', 'carne', 'bife']),
        quantidadeCompra: z.number().positive().max(999),
        unidadeCompra: unidadeCompraSchema,
      })
      .strict()
      .nullable()
      .default(null),
    desfazer: z
      .array(z.object({ rotulo: z.string().max(80), linhas: linhasSchema }).strict())
      .max(MAVI_LIMITES.passosParaDesfazer),
    naoEntendidosSeguidos: z.number().int().nonnegative().max(MAVI_LIMITES.naoEntendidosSeguidos).optional(),
  })
  .strict()

export const estadoMaviSchema = z
  .object({
    versao: z.literal(1),
    revisao: z.number().int().nonnegative(),
    versaoBase: z.string().max(160).nullable(),
    linhas: linhasSchema,
    preferencias: z.object({ mercadosClube: z.array(z.string().max(80)).max(20) }).strict(),
    atualizadoEm: z.string().max(40),
    contexto: contextoMaviSchema.optional(),
  })
  .strict()

const operacaoSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('remover'), linhaId: z.string().min(1).max(80) }).strict(),
  z
    .object({
      tipo: z.literal('trocar'),
      linhaId: z.string().min(1).max(80),
      produtoId: z.string().min(1).max(240),
    })
    .strict(),
  z
    .object({
      tipo: z.literal('mudar_quantidade'),
      linhaId: z.string().min(1).max(80),
      quantidade: z.number().positive().max(999),
    })
    .strict(),
  z.object({ tipo: z.literal('limpar') }).strict(),
])

export const pedidoConversaSchema = z
  .object({
    versao: z.literal(1),
    idMensagem: z.string().min(1).max(120),
    sessaoId: z.string().min(1).max(120).optional(),
    acao: z.enum(['mensagem', 'recalcular', 'escolher_opcao', 'editar_lista']),
    mensagem: z.string().max(MAVI_LIMITES.mensagemCaracteres).nullable(),
    estado: estadoMaviSchema,
    escolha: z
      .object({
        linhaId: z.string().min(1).max(80),
        produtoId: z.string().min(1).max(240),
      })
      .strict()
      .optional(),
    operacao: operacaoSchema.optional(),
  })
  .strict()

export const saidaParserSchema = z
  .object({
    acao: z.enum(ACOES_PARSER),
    itens: z.array(itemParserSchema).max(MAVI_LIMITES.itensPorMensagem),
    alvoLinhaId: z.string().max(80).nullable(),
    alvoTermo: z.string().max(120).nullable(),
    novaQuantidade: z.number().positive().max(999).nullable(),
    novaUnidade: unidadeCompraSchema.nullable().optional(),
    faqId: z.enum(FAQ_IDS).nullable(),
    termosNegados: z.array(z.string().max(120)).max(MAVI_LIMITES.itensPorMensagem).optional(),
    confianca: z.number().min(0).max(1),
    cobertura: z.number().min(0).max(1),
  })
  .strict()

export function estadoVazio(agora = new Date()): EstadoMavi {
  return {
    versao: 1,
    revisao: 0,
    versaoBase: null,
    linhas: [],
    preferencias: { mercadosClube: [] },
    atualizadoEm: agora.toISOString(),
  }
}
