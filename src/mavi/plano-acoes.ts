import { z } from 'zod'
import {
  FAQ_IDS,
  itensDoPlanoSchema,
  unidadeCompraSchema,
  type FaqId,
  type ItemParser,
  type UnidadeCompra,
} from './contratos'

// O que o interpretador (regras ou LLM) produz e o executor consome: uma ou mais
// ações por mensagem. Plano que não passa no schema é descartado inteiro.

export const OCASIOES = ['churrasco', 'cafe_da_manha', 'festa', 'semana'] as const
export type OcasiaoId = (typeof OCASIOES)[number]

export const ESTILOS_OCASIAO = ['economica', 'caprichada'] as const
export type EstiloOcasiao = (typeof ESTILOS_OCASIAO)[number]

/** Genéricos de carne que viram pergunta em vez de chute (generico-carne.ts). */
export const GENERICOS_CARNE = ['frango', 'carne', 'bife'] as const
export type GenericoCarneId = (typeof GENERICOS_CARNE)[number]

export type ReferenciaItem =
  | { tipo: 'termo'; termo: string }
  /** "tira esse", "coloca mais dois". */
  | { tipo: 'ultimo' }
  /** Último produto discutido fora da lista. */
  | { tipo: 'mencionado' }

export type AcaoPlano =
  | { tipo: 'adicionar'; itens: ItemParser[] }
  | { tipo: 'remover'; referencia: ReferenciaItem }
  | {
      tipo: 'trocar'
      referencia: ReferenciaItem
      destino: string
      preferencia?: 'mais_barato' | 'outra_marca'
    }
  | { tipo: 'mudar_quantidade'; referencia: ReferenciaItem; delta?: number; quantidade?: number }
  | { tipo: 'buscar'; termo: string }
  | { tipo: 'comparar' }
  | { tipo: 'total'; mercadoNome?: string }
  | { tipo: 'categorias' }
  | { tipo: 'mercados' }
  | { tipo: 'faq'; faqId: FaqId }
  | { tipo: 'papo'; subtipo: string }
  | { tipo: 'ocasiao'; ocasiao: string; pessoas: number | null; estilo?: EstiloOcasiao }
  | { tipo: 'orcamento'; tetoCentavos: number; itens: ItemParser[] }
  | { tipo: 'desfazer' }
  | { tipo: 'esclarecer'; pergunta: string }
  | {
      tipo: 'perguntar_generico'
      generico: GenericoCarneId
      quantidadeCompra: number
      unidadeCompra: UnidadeCompra
    }

export type PlanoDeAcoes = AcaoPlano[]

const ACOES_POR_PLANO = 10
const termoSchema = z.string().trim().min(1).max(120)

const referenciaSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('termo'), termo: termoSchema }).strict(),
  z.object({ tipo: z.literal('ultimo') }).strict(),
  z.object({ tipo: z.literal('mencionado') }).strict(),
])

const acaoSemCampos = <T extends string>(tipo: T) => z.object({ tipo: z.literal(tipo) }).strict()

const mudarQuantidadeSchema = z
  .object({
    tipo: z.literal('mudar_quantidade'),
    referencia: referenciaSchema,
    delta: z.number().min(-999).max(999).optional(),
    quantidade: z.number().positive().max(999).optional(),
  })
  .strict()
  .refine(({ delta, quantidade }) => (delta === undefined) !== (quantidade === undefined), {
    message: 'mudar_quantidade: esperava delta ou quantidade, só um dos dois',
  })

const acaoPlanoSchema = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('adicionar'), itens: itensDoPlanoSchema }).strict(),
  z.object({ tipo: z.literal('remover'), referencia: referenciaSchema }).strict(),
  z
    .object({
      tipo: z.literal('trocar'),
      referencia: referenciaSchema,
      destino: termoSchema,
      preferencia: z.enum(['mais_barato', 'outra_marca']).optional(),
    })
    .strict(),
  mudarQuantidadeSchema,
  z.object({ tipo: z.literal('buscar'), termo: termoSchema }).strict(),
  acaoSemCampos('comparar'),
  z.object({ tipo: z.literal('total'), mercadoNome: z.string().trim().min(1).max(80).optional() }).strict(),
  acaoSemCampos('categorias'),
  acaoSemCampos('mercados'),
  z.object({ tipo: z.literal('faq'), faqId: z.enum(FAQ_IDS) }).strict(),
  z.object({ tipo: z.literal('papo'), subtipo: z.string().min(1).max(80) }).strict(),
  z
    .object({
      tipo: z.literal('ocasiao'),
      ocasiao: z.string().min(1).max(40),
      pessoas: z.number().int().positive().max(999).nullable(),
      estilo: z.enum(ESTILOS_OCASIAO).optional(),
    })
    .strict(),
  z
    .object({
      tipo: z.literal('orcamento'),
      tetoCentavos: z.number().int().positive().max(100_000_000),
      itens: itensDoPlanoSchema,
    })
    .strict(),
  acaoSemCampos('desfazer'),
  z.object({ tipo: z.literal('esclarecer'), pergunta: z.string().trim().min(1).max(300) }).strict(),
  z
    .object({
      tipo: z.literal('perguntar_generico'),
      generico: z.enum(GENERICOS_CARNE),
      quantidadeCompra: z.number().positive().max(999),
      unidadeCompra: unidadeCompraSchema,
    })
    .strict(),
])

export const planoAcoesSchema: z.ZodType<PlanoDeAcoes> = z.array(acaoPlanoSchema).min(1).max(ACOES_POR_PLANO)
