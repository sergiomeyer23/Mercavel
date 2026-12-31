import { normalizarTexto } from './base'
import type { EstadoMavi, LinhaMavi } from './contratos'
import { acharCanonico, chaveCanonica, contemPalavras } from './produtos-canonicos'

// Qual linha da lista a pessoa quis dizer. Mais de uma candidata volta inteira:
// quem chama pergunta, em vez de escolher no chute.

/** "tira a mandioca" acha o item que entrou como "aipim". */
function linhasSemPrecoDoCanonico(linhas: LinhaMavi[], alvoTermo: string): LinhaMavi[] {
  const canonico = acharCanonico(alvoTermo)
  if (!canonico) return []
  const { produto, variante } = canonico
  return linhas.filter(
    ({ estado }) =>
      estado.tipo === 'sem_preco' &&
      estado.nome === produto.nome &&
      (!variante || estado.variante === variante),
  )
}

/**
 * O sinônimo com a linha casada no catálogo: "aipim" e a linha "mandioca". O nome do
 * produto só vale quando o termo da linha não é outro canônico: "tira o aipim" não
 * pode levar a farinha de mandioca.
 */
function linhasResolvidasDoCanonico(linhas: LinhaMavi[], alvoTermo: string): LinhaMavi[] {
  const alvo = acharCanonico(alvoTermo)
  if (!alvo) return []
  const nome = chaveCanonica(alvo.produto.nome)
  return linhas.filter(({ pedido, estado }) => {
    if (estado.tipo !== 'resolvido') return false
    const daLinha = acharCanonico(pedido.termo, pedido.textoOriginal)
    if (daLinha) {
      const mesmaVariante = !alvo.variante || alvo.variante === daLinha.variante
      return daLinha.produto === alvo.produto && mesmaVariante
    }
    return !alvo.variante && contemPalavras(chaveCanonica(estado.produtoId), nome)
  })
}

function linhasPeloTexto(linhas: LinhaMavi[], alvoTermo: string): LinhaMavi[] {
  const alvo = normalizarTexto(alvoTermo)
  return linhas.filter((linha) => {
    const termo = normalizarTexto(linha.pedido.termo)
    // Por palavra inteira: "maca" está dentro de "macarrao".
    if (linha.estado.tipo === 'sem_preco') return contemPalavras(termo, alvo) || contemPalavras(alvo, termo)
    const produtoId = linha.estado.tipo === 'resolvido' ? normalizarTexto(linha.estado.produtoId) : ''
    return (
      termo === alvo || termo.includes(alvo) || alvo.includes(termo) || produtoId.split(' ').includes(alvo)
    )
  })
}

export function linhasDoAlvo({ linhas }: EstadoMavi, alvoTermo: string | null): LinhaMavi[] {
  if (!alvoTermo) return []
  const semPreco = linhasSemPrecoDoCanonico(linhas, alvoTermo)
  if (semPreco.length > 0) return semPreco
  const peloTexto = linhasPeloTexto(linhas, alvoTermo)
  // Só quando o texto não achou nada: antes disso, tornaria única uma referência ambígua.
  return peloTexto.length > 0 ? peloTexto : linhasResolvidasDoCanonico(linhas, alvoTermo)
}

/** Sem alvo nomeado ("muda pra 3 kg", "troca por pernil"), vale a última linha, que é a do contexto. */
export function linhasDoAlvoOuUltima(estado: EstadoMavi, alvoTermo: string | null): LinhaMavi[] {
  return alvoTermo ? linhasDoAlvo(estado, alvoTermo) : estado.linhas.slice(-1)
}

export function substituirLinha(estado: EstadoMavi, nova: LinhaMavi): EstadoMavi {
  const linhas = estado.linhas.map((linha) => (linha.pedido.linhaId === nova.pedido.linhaId ? nova : linha))
  return { ...estado, linhas }
}
