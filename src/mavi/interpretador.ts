import { normalizarTexto, type BaseMavi } from './base'
import { classificarIntencao } from './classificador-intencao'
import { combustiveisDaMensagem } from './combustivel-na-mensagem'
import type { EstadoMavi } from './contratos'
import { lerPedidoGenerico, lerRespostaGenerico, planoDoGenerico } from './generico-carne'
import { lerItensDaLista } from './item-parser'
import { lerMultiAcao } from './multi-acao'
import { lerOcasiaoNova, lerOrcamento, lerRespostaPendente } from './ocasiao-na-mensagem'
import { faqDaMensagem } from './papo'
import { restoDaSaudacao } from './parser-regras'
import { planoAcoesSchema, type AcaoPlano, type PlanoDeAcoes } from './plano-acoes'
import { montarPromptPlano, type ProvedorLLM } from './provedor-llm'
import { lerReferenciaPura, lerTotalNoMercado } from './referencias-na-mensagem'

// Mensagem -> plano de ações. Null quer dizer "caso comum": o fluxo de uma ação
// (conversa.ts) já resolve, e ninguém aqui mexe no que ele faz.

const DESFAZER = /^(?:desfaz|desfazer|desfaca|volta (?:como estava|atras)|pode voltar)\b/
const COMANDO_JUNTO = /\b(?:coloca|adiciona|poe|bota|acrescenta|tira|remove|troca|muda)\b/
const CATEGORIAS = /\b(?:quais|que|quantas) (?:sao as |as )?categorias\b/

/** "vocês têm X?", "vendem X", "tem X?". O verbo sai e o que sobra é o que procurar. */
const EXISTENCIA =
  /^\s*(?:(?:e|mas|voc[eê]s?|vcs?|a[ií]|por acaso)\s+)*(?:vendem?|t[eê]m)\s+(?:algu(?:m|ma)s?\s+)?([^?!]+?)(?:\s+(?:a[ií]|[aà] venda|pra vender))?[\s?!.]*$/i
const TEM_DE_OUTRO_SENTIDO = /^(?:que|como|jeito|gente|alguem|certeza|mais barat[oa]|quant[oa]s?|quais|algo)\b/
const NA_LISTA = /\bna (?:minha )?lista\b/
const TERMOS_POR_PERGUNTA = 5

function lerPerguntaDeExistencia(mensagem: string): PlanoDeAcoes | null {
  const procurado = mensagem.normalize('NFC').match(EXISTENCIA)?.[1]
  if (!procurado) return null
  const texto = normalizarTexto(procurado)
  if (TEM_DE_OUTRO_SENTIDO.test(texto) || NA_LISTA.test(texto) || faqDaMensagem(normalizarTexto(mensagem))) {
    return null
  }
  const { itens } = lerItensDaLista(procurado)
  if (itens.length === 0) return null
  return itens
    .slice(0, TERMOS_POR_PERGUNTA)
    .map(({ termo, textoOriginal }) => ({ tipo: 'buscar', termo: (textoOriginal ?? termo).slice(0, 120) }))
}

/** O nome exato, como a alternativa que a Mavi acabou de oferecer, é sempre pedido daquele produto. */
function ehNomeDeProduto(base: BaseMavi, texto: string): boolean {
  return base.indexados.some(({ nomeNormalizado }) => nomeNormalizado === texto)
}

export function planejar(mensagem: string, estado: EstadoMavi, base: BaseMavi): PlanoDeAcoes | null {
  const frase = restoDaSaudacao(mensagem) ?? mensagem
  const texto = normalizarTexto(frase)
  if (!texto || ehNomeDeProduto(base, texto)) return null
  if (DESFAZER.test(texto) && !COMANDO_JUNTO.test(texto)) return [{ tipo: 'desfazer' }]

  const pendente = lerRespostaPendente(frase, estado)
  if (pendente) return pendente
  const genericoRespondido = lerRespostaGenerico(frase, estado)
  if (genericoRespondido) return genericoRespondido
  // "vocês têm arma?" e "tem gasolina?" não são busca no catálogo: o fluxo de uma ação responde.
  if (classificarIntencao(frase).intencao === 'papo' || combustiveisDaMensagem(frase).length > 0) return null
  const pedidoGenerico = lerPedidoGenerico(frase)
  if (pedidoGenerico) return planoDoGenerico(pedidoGenerico)
  const sozinha = (acao: AcaoPlano | null): PlanoDeAcoes | null => (acao ? [acao] : null)
  return (
    sozinha(lerOcasiaoNova(frase)) ??
    sozinha(lerOrcamento(frase)) ??
    (CATEGORIAS.test(texto) ? [{ tipo: 'categorias' }] : null) ??
    lerPerguntaDeExistencia(frase) ??
    sozinha(lerTotalNoMercado(frase, base)) ??
    sozinha(lerReferenciaPura(frase)) ??
    lerMultiAcao(frase)
  )
}

export interface InterpretacaoLLM {
  plano: PlanoDeAcoes
  tokensEntrada: number
  tokensSaida: number
}

/** Null em qualquer falha (rede, tempo, teto, schema): quem chama fica com a resposta das regras. */
export async function interpretarComLLM(
  mensagem: string,
  estado: EstadoMavi,
  provedor: ProvedorLLM,
): Promise<InterpretacaoLLM | null> {
  try {
    const { plano, tokensEntrada, tokensSaida } = await provedor.gerarPlano(
      montarPromptPlano(mensagem, estado),
    )
    const validado = planoAcoesSchema.safeParse(plano)
    if (validado.success) return { plano: validado.data, tokensEntrada, tokensSaida }
    // Só o caminho e o código do erro: o plano pode repetir o que a pessoa escreveu.
    const motivos = validado.error.issues.map(({ path, code }) => `${path.join('.')}:${code}`)
    console.error(`[mavi] plano do ${provedor.nome} recusado: ${motivos.join(', ')}`)
  } catch (erro) {
    console.error(
      `[mavi] ${provedor.nome} não respondeu: ${erro instanceof Error ? erro.message : 'erro desconhecido'}`,
    )
  }
  return null
}
