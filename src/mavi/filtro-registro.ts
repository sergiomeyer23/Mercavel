import type { RegistroConversa } from './registro-conversa'

// Filtro do registro de conversas, aplicado DEPOIS da resposta e só sobre a
// cópia que vai para `mavi_conversas` (rota -> montarRegistro -> dedupe ->
// filtro -> gravar). A conversa com a pessoa nunca é afetada.
//
// Decisão de desenho: dado pessoal é MASCARADO e a linha é mantida, marcada
// como 'filtrada'. A frase mascarada ainda ensina interpretação ("meu cpf é
// [cpf]" continua sendo um pedido com um dado no meio), e a marcação tira a
// linha do dataset até a revisão. Descarte automático (nem grava) é só para
// lixo estrutural e spam: não ensinam nada e são o vetor do flood.
//
// O veredito viaja em `desfecho.filtro.motivos`: as colunas `revisao` e
// `motivo_filtro` da tabela não são graváveis pela chave pública (grant por
// coluna, seção 9/10 do schema); a trigger da seção 10 promove o veredito.

export type ResultadoFiltroRegistro =
  { acao: 'gravar'; registro: RegistroConversa; motivos: string[] } | { acao: 'descartar'; motivos: string[] }

const MASCARA = {
  cpf: '[cpf mascarado]',
  email: '[email mascarado]',
  telefone: '[telefone mascarado]',
  sequenciaDigitos: '[numero mascarado]',
} as const

type TipoDadoPessoal = keyof typeof MASCARA

const REGEX_EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi
const REGEX_CPF_FORMATADO = /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/g
const REGEX_TELEFONE_FORMATADO = /(?:\+?55\s?)?(?:\(\d{2}\)\s?|\b\d{2}\s)(?:9\s?\d{4}|\d{4})[-\s]?\d{4}\b/g
const REGEX_SEQUENCIA_DIGITOS = /\d(?:[ .-]?\d){11,}/g
const REGEX_URL = /(?:https?:\/\/|www\.)\S+/gi

/** Dígitos verificadores do CPF: rejeita sequência repetida e confere os dois dígitos. */
export function ehCpfValido(digitos: string): boolean {
  if (!/^\d{11}$/.test(digitos) || /^(\d)\1{10}$/.test(digitos)) return false
  const conferir = (tamanho: number): boolean => {
    let soma = 0
    for (let i = 0; i < tamanho; i++) soma += Number(digitos[i]) * (tamanho + 1 - i)
    const resto = (soma * 10) % 11
    return (resto === 10 ? 0 : resto) === Number(digitos[tamanho])
  }
  return conferir(9) && conferir(10)
}

function mascararTexto(texto: string, achados: Set<TipoDadoPessoal>): string {
  let saida = texto.replace(REGEX_EMAIL, () => {
    achados.add('email')
    return MASCARA.email
  })
  saida = saida.replace(REGEX_CPF_FORMATADO, (trecho) => {
    if (!ehCpfValido(trecho.replace(/\D/g, ''))) return trecho
    achados.add('cpf')
    return MASCARA.cpf
  })
  saida = saida.replace(REGEX_TELEFONE_FORMATADO, () => {
    achados.add('telefone')
    return MASCARA.telefone
  })
  // Onze dígitos corridos: CPF sem pontuação (só mascara se os dígitos
  // conferem, para não apagar número de pedido) ou celular com DDD.
  saida = saida.replace(/\b\d{11}\b/g, (trecho) => {
    if (ehCpfValido(trecho)) {
      achados.add('cpf')
      return MASCARA.cpf
    }
    const ddd = Number(trecho.slice(0, 2))
    if (ddd >= 11 && trecho[2] === '9') {
      achados.add('telefone')
      return MASCARA.telefone
    }
    return trecho
  })
  // Por último, a sequência longa que sobrou: cartão e afins.
  saida = saida.replace(REGEX_SEQUENCIA_DIGITOS, () => {
    achados.add('sequenciaDigitos')
    return MASCARA.sequenciaDigitos
  })
  return saida
}

/** Mascara dado pessoal em toda string do registro, inclusive ecos dentro de interpretacao/desfecho. */
function mascararRegistro(registro: RegistroConversa, achados: Set<TipoDadoPessoal>): RegistroConversa {
  const andar = (valor: unknown): unknown => {
    if (typeof valor === 'string') return mascararTexto(valor, achados)
    if (Array.isArray(valor)) return valor.map(andar)
    if (valor && typeof valor === 'object') {
      return Object.fromEntries(Object.entries(valor).map(([chave, item]) => [chave, andar(item)]))
    }
    return valor
  }
  return andar(registro) as RegistroConversa
}

/** Motivos de descarte: a mensagem não ensina interpretação nenhuma. */
function motivosDeLixo(mensagem: string): string[] {
  const motivos: string[] = []
  const texto = mensagem.trim()
  if (!/[\p{L}\p{N}]/u.test(texto)) motivos.push('lixo_sem_texto')
  if (/(.)\1{11,}/u.test(texto)) motivos.push('repeticao_extrema')
  const urls = texto.match(REGEX_URL)
  if (urls && urls.length >= 3) motivos.push('spam_urls')
  // Frase curta repetida até virar a mensagem quase inteira ("compra compra compra...").
  const palavras = texto.toLowerCase().split(/\s+/).filter(Boolean)
  if (palavras.length >= 6) {
    const contagem = new Map<string, number>()
    for (const palavra of palavras) contagem.set(palavra, (contagem.get(palavra) ?? 0) + 1)
    const maior = Math.max(...contagem.values())
    if (maior / palavras.length >= 0.8) motivos.push('repeticao_extrema')
  }
  return [...new Set(motivos)]
}

export function filtrarRegistroParaGravacao(registro: RegistroConversa): ResultadoFiltroRegistro {
  const lixo = motivosDeLixo(registro.mensagem)
  if (lixo.length > 0) return { acao: 'descartar', motivos: lixo }

  const achados = new Set<TipoDadoPessoal>()
  const mascarado = mascararRegistro(registro, achados)
  if (achados.size === 0) return { acao: 'gravar', registro, motivos: [] }

  const motivos = [...achados].map((tipo) => `pii_${tipo}`)
  return {
    acao: 'gravar',
    motivos,
    registro: {
      ...mascarado,
      desfecho: { ...mascarado.desfecho, filtro: { motivos: motivos.join(',') } },
    },
  }
}
