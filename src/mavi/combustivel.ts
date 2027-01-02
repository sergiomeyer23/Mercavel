import { buscarCombustiveis } from '../busca-unificada'
import { menorPrecoPorCombustivel, nomeParaBusca, unidadeDoCombustivel, type Posto } from '../postos'
import { centavos } from './base'
import { brl, dataCurta } from './textos-conversa'
import { juntar } from './textos-sem-preco'

// Responde preço de combustível com os dados da ANP. Mesma regra do resto do site:
// preço sai com posto, fonte e data da coleta, e preço velho aparece com a data velha.

const POSTOS_CITADOS_NO_EMPATE = 4
const SIGLAS = new Set(['GLP', 'GNV', 'S10'])
const PALAVRAS_MINUSCULAS = new Set(['da', 'das', 'de', 'do', 'dos', 'e'])

const comInicialMaiuscula = (palavra: string): string => palavra.charAt(0).toUpperCase() + palavra.slice(1)

/** O CSV vem em caixa alta: "AVENIDA BRASIL" -> "Avenida Brasil", "D'ÁGUA" -> "d'Água". */
function emCaixaDeTitulo(texto: string): string {
  return texto
    .split(/\s+/)
    .map((original) => {
      const palavra = original.toLowerCase()
      if (/\w\.\w/.test(palavra)) return original
      if (palavra.startsWith("d'")) return `d'${comInicialMaiuscula(palavra.slice(2))}`
      return PALAVRAS_MINUSCULAS.has(palavra) ? palavra : comInicialMaiuscula(palavra)
    })
    .join(' ')
}

/** "FRANZONI -COMERCIO DE COMBUSTIVEIS LTDA" -> "Franzoni". */
const nomeDoPosto = ({ nome }: Posto): string =>
  emCaixaDeTitulo(nomeParaBusca(nome.replace(/\s*-\s*COM[EÉ]RCIO\b.*$/i, '')))

const nomeDoCombustivel = (combustivel: string): string =>
  combustivel
    .split(' ')
    .map((palavra) => (SIGLAS.has(palavra) ? palavra : palavra.toLowerCase()))
    .join(' ')

function descreverPosto(posto: Posto, comData: boolean): string {
  const local = [posto.endereco, posto.bairro].filter(Boolean).map((parte) => emCaixaDeTitulo(parte ?? ''))
  const detalhes = comData ? [...local, `coleta de ${dataCurta(posto.dataColeta)}`] : local
  return detalhes.length > 0 ? `${nomeDoPosto(posto)} (${detalhes.join(', ')})` : nomeDoPosto(posto)
}

function textoDoCombustivel(postos: Posto[], combustivel: string): string {
  const nome = nomeDoCombustivel(combustivel)
  const menor = menorPrecoPorCombustivel(postos).find((m) => m.combustivel === combustivel)
  if (!menor) return `Não tenho preço de ${nome} nos postos de Cascavel.`
  // `menorPrecoPorCombustivel` devolve um posto só; no empate, citar um seria esconder os outros.
  const empatados = buscarCombustiveis(postos, combustivel).filter(
    (posto) => posto.combustivel === combustivel && posto.preco === menor.preco,
  )
  const mesmaData = new Set(empatados.map(({ dataColeta }) => dataCurta(dataColeta))).size === 1
  const citados = empatados
    .slice(0, POSTOS_CITADOS_NO_EMPATE)
    .map((posto) => descreverPosto(posto, !mesmaData))
  const restantes = empatados.length - citados.length
  const onde = restantes > 0 ? `${citados.join('; ')} e mais ${restantes}` : juntar(citados, 'e')
  const empate =
    empatados.length > 1 ? `, com empate entre ${empatados.length} postos: ${onde}` : `, no ${onde}`
  const data = mesmaData ? `, coleta de ${dataCurta(menor.dataColeta)}` : ''
  const preco = `${brl(centavos(menor.preco))} por ${unidadeDoCombustivel(combustivel)}`
  return `O menor preço de ${nome} que tenho em Cascavel é ${preco}${empate}. Fonte: ANP${data}.`
}

export function textoDosCombustiveis(postos: Posto[], combustiveis: string[]): string {
  const textos = combustiveis.map((combustivel) => textoDoCombustivel(postos, combustivel))
  return `${textos.join(' ')} O preço na bomba pode ter mudado depois da coleta. Combustível não entra na lista de compras.`
}
