import { normalizarTexto, type BaseMavi } from './base'
import type { EstadoMavi, TotalMercadoCard } from './contratos'
import { compararTotal } from './ferramentas'
import { contemPalavras } from './produtos-canonicos'
import { brl, dataCurta, textoDoTotal } from './textos-conversa'
import { juntar } from './textos-sem-preco'

// "E no Festval?": o total da lista em um mercado pelo nome. Mercado fora da base
// recebe um não claro, nunca um preço aproximado.

const semTipoDeLoja = (nome: string): string =>
  normalizarTexto(nome)
    .replace(/\b(super|supermercados?|hipermercado|mercado)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** Os mercados que o nome pode ser: exato primeiro; mais de um só quando o nome é parcial. */
export function acharMercados(base: BaseMavi, nome: string): { id: string; nome: string }[] {
  const pedido = semTipoDeLoja(nome) || normalizarTexto(nome)
  if (!pedido) return []
  const candidatos = base.mercados.map((mercado) => ({
    id: mercado.id,
    nome: mercado.shortName,
    chaves: [mercado.name, mercado.shortName].map(semTipoDeLoja),
  }))
  const exatos = candidatos.filter(({ chaves }) => chaves.includes(pedido))
  const achados =
    exatos.length > 0
      ? exatos
      : candidatos.filter(({ chaves }) => chaves.some((chave) => chave && contemPalavras(chave, pedido)))
  return achados.map(({ id, nome: curto }) => ({ id, nome: curto }))
}

const comData = ({ totalCentavos, mercadoNome, dataMaisAntiga }: TotalMercadoCard): string =>
  `${brl(totalCentavos)} no ${mercadoNome}, com coleta mais antiga de ${dataCurta(dataMaisAntiga)}`

function menorTotalAtual({ completos, incompletos }: ReturnType<typeof compararTotal>): string {
  if (completos[0]) return ` O menor total completo agora é ${comData(completos[0])}.`
  if (incompletos[0]) return ` Por enquanto só tenho total parcial: ${comData(incompletos[0])}.`
  return ''
}

export function textoDoTotalNoMercado(
  base: BaseMavi,
  estado: EstadoMavi,
  mercadoNome: string,
  agora: Date,
): string {
  const achados = acharMercados(base, mercadoNome)
  if (achados.length > 1) {
    return `Qual deles: ${juntar(
      achados.map(({ nome }) => nome),
      'ou',
    )}?`
  }
  const totais = compararTotal(base, estado, agora)
  if (achados.length === 0) {
    const nomes = base.mercados.map(({ shortName }) => shortName)
    return `Não acompanho ${mercadoNome}, então não tenho preço de lá. Hoje comparo ${juntar(nomes, 'e')}.${menorTotalAtual(totais)}`
  }
  if (estado.linhas.length === 0) return textoDoTotal(base, estado, agora)

  const [{ id, nome }] = achados
  const total = [...totais.completos, ...totais.incompletos].find(({ mercadoId }) => mercadoId === id)
  if (!total) return `O ${nome} não tem preço na base para os itens da sua lista.${menorTotalAtual(totais)}`
  const valor = `${brl(total.totalCentavos)}, com coleta mais antiga de ${dataCurta(total.dataMaisAntiga)}`
  if (!total.completo) {
    const faltantes = total.faltantes.map(({ rotulo }) => rotulo)
    return `No ${nome} dá ${valor}, mas é total parcial: ${faltantes.length === 1 ? 'falta' : 'faltam'} ${juntar(faltantes, 'e')}.`
  }
  const maisBarato = totais.completos[0]
  const comparacao =
    maisBarato.totalCentavos === total.totalCentavos ? ' É o menor total completo.' : menorTotalAtual(totais)
  return `No ${nome}, sua lista completa fica em ${valor}.${comparacao}`
}
