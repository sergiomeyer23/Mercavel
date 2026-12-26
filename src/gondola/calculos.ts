// Lógica pura da Lista Genérica + Conferência Gôndola × Caixa.
// Sem acesso a DOM, localStorage ou rede: tudo testável isoladamente.

import { LIMITES_COMPRA } from './tipos'
import type {
  CompraFechada,
  ItemCompraFechada,
  ItemConferenciaEntrada,
  ItemListaGenerica,
  PayloadCompraSupabase,
} from './tipos'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,59}$/

export function arredondarCentavos(valor: number): number {
  if (!Number.isFinite(valor)) return 0
  const r = Math.round((valor + Number.EPSILON) * 100) / 100
  return Object.is(r, -0) ? 0 : r
}

/**
 * Converte texto digitado em português ("12,90", "12.90", "R$ 1.234,56") para número em reais.
 * Devolve null quando vazio, inválido, negativo ou acima do limite razoável.
 */
export function parsearPrecoBr(texto: string): number | null {
  const limpo = texto.replace(/R\$/gi, '').replace(/\s+/g, '').trim()
  if (!limpo) return null
  let normalizado = limpo
  if (limpo.includes(',') && limpo.includes('.')) {
    // ex.: 1.234,56 -> remove milhar e troca vírgula por ponto
    normalizado = limpo.replace(/\./g, '').replace(',', '.')
  } else if (limpo.includes(',')) {
    normalizado = limpo.replace(',', '.')
  }
  if (!/^\d+(\.\d+)?$/.test(normalizado)) return null
  const num = Number(normalizado)
  if (!Number.isFinite(num) || num < 0 || num > LIMITES_COMPRA.maxPreco) return null
  return arredondarCentavos(num)
}

export function formatarCampoPreco(valor: number | null): string {
  if (valor === null || !Number.isFinite(valor)) return ''
  return valor.toFixed(2).replace('.', ',')
}

export function limparQuantidade(valor: number): number {
  if (!Number.isFinite(valor) || valor <= 0) return 1
  return Math.min(arredondarCentavos(valor), LIMITES_COMPRA.maxQuantidade)
}

export function subtotalGondolaItem(
  item: Pick<ItemListaGenerica, 'quantidade' | 'precoGondola' | 'modoPreco'>,
): number {
  if (item.precoGondola === null || !Number.isFinite(item.precoGondola) || item.precoGondola < 0) return 0
  if (item.modoPreco === 'total') return arredondarCentavos(item.precoGondola)
  return arredondarCentavos(item.precoGondola * limparQuantidade(item.quantidade))
}

export interface ResumoListaAtiva {
  totalItens: number
  qtdPegos: number
  totalGondolaPegos: number
  totalGondolaLista: number
  pegosSemPreco: number
  itensSemPreco: number
}

export function resumoListaAtiva(itens: readonly ItemListaGenerica[]): ResumoListaAtiva {
  let qtdPegos = 0
  let totalGondolaPegos = 0
  let totalGondolaLista = 0
  let pegosSemPreco = 0
  let itensSemPreco = 0

  for (const item of itens) {
    const sub = subtotalGondolaItem(item)
    totalGondolaLista += sub
    if (item.precoGondola === null) itensSemPreco++
    if (item.pego) {
      qtdPegos++
      totalGondolaPegos += sub
      if (item.precoGondola === null) pegosSemPreco++
    }
  }

  return {
    totalItens: itens.length,
    qtdPegos,
    totalGondolaPegos: arredondarCentavos(totalGondolaPegos),
    totalGondolaLista: arredondarCentavos(totalGondolaLista),
    pegosSemPreco,
    itensSemPreco,
  }
}

export interface ResumoConferenciaCaixa {
  itens: ItemCompraFechada[]
  totalGondola: number
  totalCaixaCalculado: number
  totalCaixa: number
  divergenciaItens: number
  divergenciaTotal: number
  /** Diferença entre o cupom digitado e a soma calculada dos itens (quando cupom foi informado). */
  diferencaCupomVsItens: number | null
  qtdItens: number
  qtdDivergentes: number
}

/**
 * Calcula a conferência Gôndola × Caixa por item e no total.
 * Se o usuário informou um preço diferente no caixa para um item, usa o preço do caixa naquele item.
 * Se também informou o total pago no cupom, esse total prevalece como `totalCaixa` para a divergência total.
 */
export function calcularConferenciaCaixa(
  entradas: readonly ItemConferenciaEntrada[],
  totalCaixaInformado: number | null,
): ResumoConferenciaCaixa {
  const itens: ItemCompraFechada[] = entradas.map((entrada) => {
    const qtd = limparQuantidade(entrada.quantidade)
    const subGondola = subtotalGondolaItem(entrada)
    const precoUnitGondola =
      entrada.precoGondola === null
        ? null
        : entrada.modoPreco === 'total'
          ? arredondarCentavos(entrada.precoGondola / qtd)
          : arredondarCentavos(entrada.precoGondola)

    const informouCaixa = entrada.divergenteNoCaixa && entrada.precoCaixa !== null && Number.isFinite(entrada.precoCaixa)
    const subCaixa = informouCaixa
      ? entrada.modoPreco === 'total'
        ? arredondarCentavos(entrada.precoCaixa as number)
        : arredondarCentavos((entrada.precoCaixa as number) * qtd)
      : subGondola
    const precoUnitCaixa = informouCaixa
      ? entrada.modoPreco === 'total'
        ? arredondarCentavos((entrada.precoCaixa as number) / qtd)
        : arredondarCentavos(entrada.precoCaixa as number)
      : precoUnitGondola

    const divergenciaValor = arredondarCentavos(subCaixa - subGondola)
    const divergente = informouCaixa && divergenciaValor !== 0

    return {
      nomeItem: entrada.nome.trim().slice(0, LIMITES_COMPRA.maxNomeItem),
      quantidade: qtd,
      ...(entrada.unidade ? { unidade: entrada.unidade } : {}),
      ...(entrada.setor ? { setor: entrada.setor } : {}),
      modoPreco: entrada.modoPreco,
      precoGondola: precoUnitGondola,
      precoCaixa: precoUnitCaixa,
      subtotalGondola: subGondola,
      subtotalCaixa: subCaixa,
      divergente,
      divergenciaValor,
    }
  })

  const totalGondola = arredondarCentavos(itens.reduce((s, i) => s + i.subtotalGondola, 0))
  const totalCaixaCalculado = arredondarCentavos(itens.reduce((s, i) => s + i.subtotalCaixa, 0))
  const divergenciaItens = arredondarCentavos(itens.reduce((s, i) => s + i.divergenciaValor, 0))
  const cupomValido =
    totalCaixaInformado !== null && Number.isFinite(totalCaixaInformado) && totalCaixaInformado >= 0
      ? arredondarCentavos(totalCaixaInformado)
      : null
  const totalCaixa = cupomValido ?? totalCaixaCalculado
  const divergenciaTotal = arredondarCentavos(totalCaixa - totalGondola)
  const diferencaCupomVsItens = cupomValido !== null ? arredondarCentavos(cupomValido - totalCaixaCalculado) : null
  const qtdDivergentes = itens.filter((i) => i.divergente).length

  return {
    itens,
    totalGondola,
    totalCaixaCalculado,
    totalCaixa,
    divergenciaItens,
    divergenciaTotal,
    diferencaCupomVsItens,
    qtdItens: itens.length,
    qtdDivergentes,
  }
}

/**
 * Converte uma compra fechada do histórico em uma nova lista pronta para reusar:
 * zera os checks (`pego: false`), limpa o preço atual da gôndola e preserva o preço anterior como referência visual.
 */
export function prepararReusoLista(compra: CompraFechada, gerarId: () => string): ItemListaGenerica[] {
  return compra.itens.map((item) => ({
    id: gerarId(),
    nome: item.nomeItem,
    quantidade: limparQuantidade(item.quantidade),
    ...(item.unidade ? { unidade: item.unidade } : {}),
    ...(item.setor ? { setor: item.setor } : {}),
    pego: false,
    precoGondola: null,
    modoPreco: item.modoPreco ?? 'unitario',
    precoAnterior: item.precoCaixa ?? item.precoGondola ?? null,
  }))
}

export type ResultadoValidacaoPayload =
  | { ok: true; payload: PayloadCompraSupabase }
  | { ok: false; erro: string }

/**
 * Valida uma compra fechada contra os limites e constraints do banco antes de enviar ao Supabase.
 */
export function validarPayloadCompra(compra: CompraFechada): ResultadoValidacaoPayload {
  if (!UUID_RE.test(compra.clientUuid)) {
    return { ok: false, erro: 'Identificador da compra inválido.' }
  }
  const idAnonimo = compra.idAnonimo.trim()
  if (!idAnonimo || idAnonimo.length > LIMITES_COMPRA.maxIdAnonimo) {
    return { ok: false, erro: 'Identificador anônimo inválido.' }
  }
  const mercadoNome = compra.mercadoNome.trim()
  if (!mercadoNome || mercadoNome.length > LIMITES_COMPRA.maxMercadoNome) {
    return { ok: false, erro: 'Informe o nome do mercado.' }
  }
  const mercadoSlug = compra.mercadoSlug ? compra.mercadoSlug.trim().toLowerCase() : null
  if (mercadoSlug !== null && !SLUG_RE.test(mercadoSlug)) {
    return { ok: false, erro: 'Código do mercado inválido.' }
  }
  if (!Array.isArray(compra.itens) || compra.itens.length === 0) {
    return { ok: false, erro: 'A compra precisa ter pelo menos um item.' }
  }
  if (compra.itens.length > LIMITES_COMPRA.maxItens) {
    return { ok: false, erro: `Limite de ${LIMITES_COMPRA.maxItens} itens por compra.` }
  }
  if (!Number.isFinite(compra.totalGondola) || compra.totalGondola < 0 || compra.totalGondola > LIMITES_COMPRA.maxTotal) {
    return { ok: false, erro: 'Total da gôndola inválido.' }
  }
  if (
    compra.totalCaixa !== null &&
    (!Number.isFinite(compra.totalCaixa) || compra.totalCaixa < 0 || compra.totalCaixa > LIMITES_COMPRA.maxTotal)
  ) {
    return { ok: false, erro: 'Total do caixa inválido.' }
  }
  if (Number.isNaN(Date.parse(compra.fechadaEm))) {
    return { ok: false, erro: 'Data de fechamento inválida.' }
  }

  const pItens = []
  for (const item of compra.itens) {
    const nome = item.nomeItem.trim()
    if (!nome || nome.length > LIMITES_COMPRA.maxNomeItem) {
      return { ok: false, erro: 'Nome de item inválido.' }
    }
    if (!Number.isFinite(item.quantidade) || item.quantidade <= 0 || item.quantidade > LIMITES_COMPRA.maxQuantidade) {
      return { ok: false, erro: `Quantidade inválida em "${nome}".` }
    }
    if (item.precoGondola !== null && (!Number.isFinite(item.precoGondola) || item.precoGondola < 0 || item.precoGondola > LIMITES_COMPRA.maxPreco)) {
      return { ok: false, erro: `Preço de gôndola inválido em "${nome}".` }
    }
    if (item.precoCaixa !== null && (!Number.isFinite(item.precoCaixa) || item.precoCaixa < 0 || item.precoCaixa > LIMITES_COMPRA.maxPreco)) {
      return { ok: false, erro: `Preço de caixa inválido em "${nome}".` }
    }
    pItens.push({
      nome_item: nome,
      quantidade: arredondarCentavos(item.quantidade),
      preco_gondola: item.precoGondola === null ? null : arredondarCentavos(item.precoGondola),
      preco_caixa: item.precoCaixa === null ? null : arredondarCentavos(item.precoCaixa),
      divergente: Boolean(item.divergente),
      divergencia_valor: arredondarCentavos(item.divergenciaValor),
    })
  }

  return {
    ok: true,
    payload: {
      p_client_uuid: compra.clientUuid,
      p_id_anonimo: idAnonimo,
      p_mercado_slug: mercadoSlug,
      p_mercado_nome: mercadoNome,
      p_total_gondola: arredondarCentavos(compra.totalGondola),
      p_total_caixa: compra.totalCaixa === null ? null : arredondarCentavos(compra.totalCaixa),
      p_divergencia_total: arredondarCentavos(compra.divergenciaTotal),
      p_qtd_itens: pItens.length,
      p_qtd_divergentes: pItens.filter((i) => i.divergente).length,
      p_fechada_em: compra.fechadaEm,
      p_itens: pItens,
    },
  }
}
