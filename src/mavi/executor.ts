import type { BaseMavi } from './base'
import {
  aplicarDesfazer,
  atualizarContextoAposMutacao,
  comContexto,
  contextoDoEstado,
  resolverReferencia,
  rotuloDaMutacao,
  semPendencias,
} from './contexto'
import type { CardMavi, ContextoMavi, EstadoMavi, ExpressaoMavi, ItemBarrado } from './contratos'
import { executarEdicao, type AcaoDeEdicao } from './executor-edicao'
import { faqDoSite, produtoComparado } from './ferramentas'
import { buscarProdutos, listarCategorias, listarMercados } from './ferramentas-busca'
import { PERGUNTAS_DOS_GENERICOS, termosDasOpcoes } from './generico-carne'
import { sugerirParaOcasiao } from './ocasioes'
import { montarComOrcamento } from './orcamento'
import type { AcaoPlano, PlanoDeAcoes } from './plano-acoes'
import { adicionarItens } from './portao-existencia'
import { revalidarEstado } from './resolucao-canonica'
import { textoAposAdicionar, textoConversa, textoDaLista, textoDoTotal } from './textos-conversa'
import {
  PERGUNTA_DE_ESTILO,
  textoDaBusca,
  textoDaProposta,
  textoDasCategorias,
  textoDoOrcamento,
  textoDosMercados,
} from './textos-plano'
import { textoDoTotalNoMercado } from './total-no-mercado'

// Executa o plano em ordem. Cada ação passa por uma ferramenta determinística e o
// texto só confirma o que ela devolveu; ação que falha é relatada e as outras seguem.

export interface OpcoesDoPlano {
  agora: Date
  idMensagem: string
  mensagem: string
}

export interface ResultadoDaAcao {
  estado: EstadoMavi
  texto: string
  cards?: CardMavi[]
  avisos?: string[]
  barrados?: ItemBarrado[]
  expressao?: ExpressaoMavi
}

export interface ResultadoDoPlano {
  estado: EstadoMavi
  texto: string
  cards: CardMavi[]
  avisos: string[]
  barrados: ItemBarrado[]
  expressao?: ExpressaoMavi
}

function ajustarContexto(estado: EstadoMavi, parcial: Partial<ContextoMavi>): EstadoMavi {
  return comContexto(estado, { ...contextoDoEstado(estado), ...parcial })
}

function executarAdicao(
  base: BaseMavi,
  estado: EstadoMavi,
  { itens }: Extract<AcaoPlano, { tipo: 'adicionar' }>,
  { idMensagem, mensagem }: OpcoesDoPlano,
): ResultadoDaAcao {
  const adicao = adicionarItens(base, estado, itens, idMensagem, mensagem)
  const { propostaPendente, genericoPendente } = contextoDoEstado(estado)
  const montouProposta =
    propostaPendente !== null && JSON.stringify(propostaPendente.itens) === JSON.stringify(itens)
  // A resposta à pergunta do genérico entra pelo termo concreto da opção: é ela
  // que fecha a pendência, como a proposta confirmada fecha a da ocasião.
  const resolveuGenerico =
    genericoPendente !== null &&
    itens.some((item) => termosDasOpcoes(genericoPendente.generico).includes(item.termo))
  const estadoFinal = montouProposta
    ? semPendencias(adicao.estado)
    : resolveuGenerico
      ? ajustarContexto(adicao.estado, { genericoPendente: null })
      : adicao.estado
  return {
    estado: estadoFinal,
    texto: textoAposAdicionar(base, adicao),
    barrados: adicao.rejeitados,
  }
}

function executarPerguntaGenerico(
  estado: EstadoMavi,
  { generico, quantidadeCompra, unidadeCompra }: Extract<AcaoPlano, { tipo: 'perguntar_generico' }>,
): ResultadoDaAcao {
  return {
    estado: ajustarContexto(estado, { genericoPendente: { generico, quantidadeCompra, unidadeCompra } }),
    texto: PERGUNTAS_DOS_GENERICOS[generico].pergunta,
    expressao: 'qual-voce-quer',
  }
}

function executarBusca(
  base: BaseMavi,
  estado: EstadoMavi,
  termo: string,
  { agora }: OpcoesDoPlano,
): ResultadoDaAcao {
  const busca = buscarProdutos(base, termo, agora)
  const comparado = busca.menorOferta && produtoComparado(base, busca.menorOferta.produtoId, agora)
  return {
    estado: ajustarContexto(estado, { ultimoTermoMencionado: termo }),
    texto: textoDaBusca(busca),
    cards: comparado ? [{ tipo: 'produto', ...comparado }] : [],
  }
}

function executarOcasiao(
  base: BaseMavi,
  estado: EstadoMavi,
  { ocasiao, pessoas, estilo }: Extract<AcaoPlano, { tipo: 'ocasiao' }>,
  { agora }: OpcoesDoPlano,
): ResultadoDaAcao {
  const ocasiaoPendente = { ocasiao, pessoas }
  // Sem estilo ainda dá para saber se existe modelo: não faz pergunta que não vai atender.
  const proposta = sugerirParaOcasiao(base, ocasiao, pessoas, estilo ?? 'economica', agora)
  if (!proposta || proposta.itens.length === 0) {
    return {
      estado: semPendencias(estado),
      texto: 'Para essa ocasião eu não tenho sugestão pronta. Me diz os produtos que eu monto a lista.',
      expressao: 'qual-voce-quer',
    }
  }
  if (!estilo) {
    return {
      estado: ajustarContexto(estado, { ocasiaoPendente, propostaPendente: null }),
      texto: PERGUNTA_DE_ESTILO,
      expressao: 'qual-voce-quer',
    }
  }
  const { rotulos, itens } = proposta
  return {
    // A ocasião fica junto: dá para pedir a versão caprichada depois de ver a econômica.
    estado: ajustarContexto(estado, { ocasiaoPendente, propostaPendente: { rotulos, itens } }),
    texto: textoDaProposta(proposta, pessoas),
    expressao: 'qual-voce-quer',
  }
}

function executarOrcamento(
  base: BaseMavi,
  estado: EstadoMavi,
  { itens, tetoCentavos }: Extract<AcaoPlano, { tipo: 'orcamento' }>,
  { agora, idMensagem }: OpcoesDoPlano,
): ResultadoDaAcao {
  const montagem = montarComOrcamento(base, estado, itens, tetoCentavos, { agora, idMensagem })
  return {
    estado: ajustarContexto(montagem.estado, { orcamentoCentavos: tetoCentavos }),
    texto: textoDoOrcamento(montagem, tetoCentavos, estado.linhas.length > 0),
  }
}

function executarDesfazer(base: BaseMavi, estado: EstadoMavi): ResultadoDaAcao {
  const anterior = aplicarDesfazer(estado)
  if (!anterior) return { estado, texto: 'Não tem nenhuma alteração para desfazer.' }
  // A lista guardada pode ter produto que saiu da base desde então.
  const valido = revalidarEstado(base, anterior)
  return { estado: valido, texto: `Pronto, desfiz a última alteração. ${textoDaLista(valido)}` }
}

function executarPapo(estado: EstadoMavi, subtipo: string): ResultadoDaAcao {
  if (subtipo === 'limpar_lista') {
    return {
      estado: semPendencias({ ...estado, linhas: [] }),
      texto: 'Pronto, limpei sua lista de compras. Me manda os produtos quando quiser começar outra.',
      expressao: 'lista-vazia',
    }
  }
  const depois = subtipo === 'recusa_proposta' ? semPendencias(estado) : estado
  return { estado: depois, ...textoConversa(subtipo, estado) }
}

function executarAcao(
  base: BaseMavi,
  estado: EstadoMavi,
  acao: AcaoPlano,
  opcoes: OpcoesDoPlano,
): ResultadoDaAcao {
  switch (acao.tipo) {
    case 'adicionar':
      return executarAdicao(base, estado, acao, opcoes)
    case 'remover':
    case 'trocar':
    case 'mudar_quantidade':
      return executarReferenciada(base, estado, acao, opcoes)
    case 'buscar':
      return executarBusca(base, estado, acao.termo, opcoes)
    case 'comparar':
      return { estado, texto: textoDoTotal(base, estado, opcoes.agora) }
    case 'total':
      return {
        estado,
        texto: acao.mercadoNome
          ? textoDoTotalNoMercado(base, estado, acao.mercadoNome, opcoes.agora)
          : textoDoTotal(base, estado, opcoes.agora),
      }
    case 'categorias':
      return { estado, texto: textoDasCategorias(listarCategorias(base)) }
    case 'mercados':
      return { estado, texto: textoDosMercados(listarMercados(base)) }
    case 'faq': {
      const faq = faqDoSite(base, acao.faqId)
      return { estado, texto: faq.texto, cards: [{ tipo: 'faq', perguntaId: acao.faqId, ...faq }] }
    }
    case 'papo':
      return executarPapo(estado, acao.subtipo)
    case 'ocasiao':
      return executarOcasiao(base, estado, acao, opcoes)
    case 'orcamento':
      return executarOrcamento(base, estado, acao, opcoes)
    case 'desfazer':
      return executarDesfazer(base, estado)
    case 'esclarecer':
      return { estado, texto: acao.pergunta, expressao: 'qual-voce-quer' }
    case 'perguntar_generico':
      return executarPerguntaGenerico(estado, acao)
  }
}

function executarReferenciada(
  base: BaseMavi,
  estado: EstadoMavi,
  acao: AcaoDeEdicao,
  { mensagem }: OpcoesDoPlano,
): ResultadoDaAcao {
  return executarEdicao({ base, estado, mensagem, alvo: resolverReferencia(estado, acao.referencia) }, acao)
}

/** O id da linha nasce do id da mensagem: cada ação precisa do seu para não repetir. */
const idDaAcao = (idMensagem: string, indice: number): string =>
  indice === 0 ? idMensagem : `${idMensagem.slice(0, 60)}-a${indice}`

export function executarPlano(
  base: BaseMavi,
  estado: EstadoMavi,
  plano: PlanoDeAcoes,
  opcoes: OpcoesDoPlano,
): ResultadoDoPlano {
  // Cópia: a soma em item repetido altera a própria linha, e o "antes" mudaria junto.
  let atual = structuredClone(estado)
  let antes = structuredClone(estado)
  const textos: string[] = []
  const cards: CardMavi[] = []
  const avisos = new Set<string>()
  const barrados: ItemBarrado[] = []
  let expressao: ExpressaoMavi | undefined

  plano.forEach((acao, indice) => {
    const resultado = executarAcao(base, atual, acao, {
      ...opcoes,
      idMensagem: idDaAcao(opcoes.idMensagem, indice),
    })
    atual = resultado.estado
    // Desfazer não é mudança nova: o que vier depois dele é que conta para o próximo passo.
    if (acao.tipo === 'desfazer') antes = structuredClone(atual)
    textos.push(resultado.texto)
    cards.push(...(resultado.cards ?? []))
    resultado.avisos?.forEach((aviso) => avisos.add(aviso))
    barrados.push(...(resultado.barrados ?? []))
    expressao = resultado.expressao ?? expressao
  })
  return {
    estado: atualizarContextoAposMutacao(antes, atual, rotuloDaMutacao(antes, atual)),
    texto: textos.join(' '),
    cards,
    avisos: [...avisos],
    barrados,
    expressao,
  }
}
