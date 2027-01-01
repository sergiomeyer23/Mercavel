import type { BuscaDeProduto, CategoriaListada } from './ferramentas-busca'
import { nomeDaOcasiao, PESSOAS_PADRAO, type PropostaDeOcasiao } from './ocasioes'
import type { MontagemComOrcamento, ResumoDePrecos } from './orcamento'
import { SEM_PRECO_NOS_MERCADOS } from './produtos-canonicos'
import { brl, dataCurta } from './textos-conversa'
import { juntar } from './textos-sem-preco'

// Textos das ações que só existem no plano. Mesma régua de textos-conversa.ts:
// frase curta, número vindo da ferramenta, preço com mercado e data.

export function textoDaBusca({
  encontrou,
  rotulo,
  menorOferta,
  ofertaPorKg,
  opcoes,
  semPreco,
}: BuscaDeProduto): string {
  if (menorOferta) {
    return `Tem, sim: ${rotulo}. O menor preço é ${brl(menorOferta.precoCentavos)} no ${menorOferta.mercadoNome}, fonte ${menorOferta.fonte}, coleta de ${dataCurta(menorOferta.coletadoEm)}.`
  }
  if (ofertaPorKg) {
    return `Tem, sim: ${rotulo}. O quilo está a partir de ${brl(ofertaPorKg.precoKgCentavos)} no ${ofertaPorKg.mercadoNome}, fonte ${ofertaPorKg.fonte}, coleta de ${dataCurta(ofertaPorKg.coletadoEm)}.`
  }
  if (encontrou) {
    const exemplos = opcoes.length > 0 ? `: ${juntar(opcoes.slice(0, 3), 'e')}` : ''
    return `Tem mais de uma opção de ${rotulo}${exemplos}.`
  }
  if (semPreco) {
    return `${rotulo}: ${SEM_PRECO_NOS_MERCADOS.toLowerCase()}. Dá para pôr na lista, só não tenho o valor.`
  }
  const parecidos = opcoes.length > 0 ? ` De parecido, existe: ${opcoes.slice(0, 3).join('; ')}.` : ''
  return `Não encontrei ${rotulo} no Mercavel.${parecidos}`
}

export function textoDasCategorias(categorias: CategoriaListada[]): string {
  return `Eu ajudo com ${juntar(
    categorias.map(({ nome }) => nome),
    'e',
  )}. Me diz um produto que eu vejo se tem preço.`
}

export function textoDosMercados(mercados: { nome: string; ultimaColeta: string | null }[]): string {
  const comData = mercados.map(({ nome, ultimaColeta }) => `${nome} (coleta de ${dataCurta(ultimaColeta)})`)
  return `Hoje eu comparo ${juntar(comData, 'e')}.`
}

const deOndeVem = ({ mercados, coletaMaisAntiga }: ResumoDePrecos): string =>
  `somando o menor preço de cada item (${juntar(mercados, 'e')}, coleta mais antiga de ${dataCurta(coletaMaisAntiga)})`

export const PERGUNTA_DE_ESTILO = 'Você quer uma lista mais econômica ou prefere caprichar?'

export function textoDaProposta(
  { ocasiao, pessoas, rotulos, semPreco, resumo }: PropostaDeOcasiao,
  pessoasInformadas: number | null,
): string {
  const para =
    pessoasInformadas === null
      ? `Pensei em ${PESSOAS_PADRAO} pessoas`
      : `Para ${pessoas} ${pessoas === 1 ? 'pessoa' : 'pessoas'}`
  const partes = [`${para}, sugiro para ${nomeDaOcasiao(ocasiao)}: ${juntar(rotulos, 'e')}.`]
  if (resumo.totalCentavos > 0) {
    partes.push(`Dá uns ${brl(resumo.totalCentavos)}, ${deOndeVem(resumo)}.`)
  }
  if (semPreco.length > 0) {
    partes.push(`Ainda sem preço, fora dessa conta: ${juntar(semPreco, 'e')}.`)
  }
  partes.push('Quer que eu monte?')
  return partes.join(' ')
}

export function textoDoOrcamento(
  montagem: MontagemComOrcamento,
  tetoCentavos: number,
  tinhaItens: boolean,
): string {
  const { incluidos, fora, totalCentavos } = montagem
  const deFora = juntar(
    fora.map(({ rotulo, motivo }) => `${rotulo} (${motivo})`),
    'e',
  )
  const teto = brl(tetoCentavos)
  if (incluidos.length === 0) return `Não coloquei nada dentro de ${teto}. Ficou de fora: ${deFora}.`
  const contando = tinhaItens ? ', contando o que já estava na lista' : ''
  const partes = [
    `Coloquei ${juntar(incluidos, 'e')}, dentro de ${teto}.`,
    `O total dá ${brl(totalCentavos)}${contando}, ${deOndeVem(montagem)}.`,
  ]
  if (fora.length > 0) partes.push(`Ficou de fora: ${deFora}.`)
  return partes.join(' ')
}
