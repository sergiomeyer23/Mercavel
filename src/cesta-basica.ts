// Recorte de cesta básica da home (trava T1, decisão do Sérgio em 02/01/2027).
// A base não tem categoria de cesta: o recorte é esta lista, versionada aqui para ser auditada.
// Mudou a regra? Suba VERSAO_CESTA_BASICA e refaça a tabela de validação do despacho.

import type { DiferencaPortal } from './resumo-portal'

export const VERSAO_CESTA_BASICA = '2027-01-02'

export interface GrupoDaCesta {
  id: string
  rotulo: string
  /** O nome precisa casar com TODAS (sem acento, minúsculas). */
  inclui: RegExp[]
  /** Basta casar com UMA para sair; soma com EXCLUSOES_GERAIS. */
  exclui?: RegExp[]
}

// Categoria "creme vegetal funcional ou premium" (decisão do Sérgio em 02/01/2027): o grupo da cesta é
// margarina comum, e esta categoria fica fora dele seja qual for a marca. As lojas cadastram esses
// produtos como "Margarina", sem dizer a categoria; os nomes de linha abaixo são só o jeito de
// reconhecê-la. Apareceu outra linha funcional ou premium? Entra aqui.
const CREME_VEGETAL_FUNCIONAL_OU_PREMIUM = /\bcreme vegetal\b|\bbecel\b|\baera\b/

/**
 * Fora de qualquer grupo: gourmet, importado, dieta especial, creme vegetal funcional ou premium e
 * versões que não são o básico.
 */
export const EXCLUSOES_GERAIS: RegExp[] = [
  /\bgourmet\b/,
  /\bimportad[oa]s?\b/,
  /\bsem gluten\b/,
  /\bsem lactose\b|\bzero lactose\b/,
  /\brosa\b|\bhimalaia\b/,
  /\borganic[oa]s?\b/,
  /\bpremium\b/,
  CREME_VEGETAL_FUNCIONAL_OU_PREMIUM,
  /\blight\b|\bdiet\b|\bzero\b|\bfit\b/,
]

// Marcas de massa importada ou de linha superior que não trazem "importado" no nome.
const MASSA_ESPECIAL =
  /\bbarilla\b|\bpaganini\b|\bde cecco\b|\bkarui\b|\bmezzani\b|\bsuperiore\b|\bgrano duro\b|\btrigo duro\b/

export const GRUPOS_DA_CESTA: GrupoDaCesta[] = [
  {
    id: 'arroz',
    rotulo: 'Arroz 5 kg',
    inclui: [/^arroz\b/, /\b5 ?kg\b/],
    exclui: [/\bjapones\b|\bgohan\b|\barboreo\b|\bcarnaroli\b|\bintegral\b/],
  },
  {
    id: 'feijao',
    rotulo: 'Feijão carioca ou preto 1 kg',
    inclui: [/^feijao\b/, /\bcarioca\b|\bpreto\b/, /\b1 ?kg\b/],
  },
  {
    id: 'cafe',
    rotulo: 'Café em pó 500 g',
    inclui: [/^cafe\b/, /\b500 ?g\b/],
    exclui: [/\bsoluvel\b|\bcapsulas?\b|\bdescafeinado\b|\bespecial\b|\bem graos?\b/],
  },
  {
    id: 'leite',
    rotulo: 'Leite integral 1 L',
    inclui: [/^leite\b/, /\bintegral\b/, /\b1 ?l\b/],
    exclui: [/\bem po\b|\bfermentado\b|\bcondensado\b|\bcoco\b/],
  },
  {
    id: 'oleo',
    rotulo: 'Óleo de soja 900 ml',
    inclui: [/^oleo de soja\b/, /\b900 ?ml\b/],
  },
  {
    id: 'acucar',
    rotulo: 'Açúcar cristal ou refinado 1 a 5 kg',
    inclui: [/^acucar\b/, /\bcristal\b|\brefinado\b/, /\b[125] ?kg\b/],
    exclui: [/\bdemerara\b|\bmascavo\b|\bconfeiteiro\b/],
  },
  {
    id: 'farinha-trigo',
    rotulo: 'Farinha de trigo 1 ou 5 kg',
    inclui: [/^farinha de trigo\b/, /\b[15] ?kg\b/],
    exclui: [/\bintegral\b/],
  },
  {
    id: 'macarrao',
    rotulo: 'Macarrão 500 g',
    inclui: [/^macarrao\b/, /\b500 ?g\b/],
    exclui: [
      MASSA_ESPECIAL,
      /\binstantaneo\b|\bintegral\b|\bintegrale\b|\bde arroz\b|\bde milho\b|\boriental\b|\byakissoba\b/,
    ],
  },
  {
    id: 'sal',
    rotulo: 'Sal refinado 1 kg',
    inclui: [/^sal\b/, /\brefinado\b/, /\b1 ?kg\b/],
  },
  {
    id: 'margarina',
    rotulo: 'Margarina comum 500 g',
    inclui: [/^margarina\b/, /\b500 ?g\b/],
  },
  {
    id: 'molho-tomate',
    rotulo: 'Molho ou extrato de tomate 300 g',
    inclui: [/^(molho|extrato) de tomate\b/, /\b300 ?g\b/],
    exclui: [/\bazeitona\b|\bbolonhesa\b|\bpizza\b|\bmanjericao\b|\bervas\b|\bsabores\b|\bcebola\b/],
  },
  {
    id: 'fuba',
    rotulo: 'Fubá 1 kg',
    inclui: [/^fuba\b/, /\b1 ?kg\b/],
  },
  {
    id: 'ovos',
    rotulo: 'Ovos de galinha',
    inclui: [/^ovos?\b/, /\b\d+ ?un\b|\bduzia\b/],
    exclui: [/\bcodorna\b|\bcaipira\b|\bchocolate\b|\bhappy eggs\b/],
  },
]

function normalizarNome(nome: string): string {
  return nome
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/** Grupo da cesta a que o produto pertence, ou null quando ele não é de cesta básica. */
export function grupoDaCesta(nome: string): GrupoDaCesta | null {
  const limpo = normalizarNome(nome)
  if (EXCLUSOES_GERAIS.some((regra) => regra.test(limpo))) return null
  return (
    GRUPOS_DA_CESTA.find(
      (grupo) =>
        grupo.inclui.every((regra) => regra.test(limpo)) && !grupo.exclui?.some((regra) => regra.test(limpo)),
    ) ?? null
  )
}

const economiaPercentual = (item: DiferencaPortal): number => item.diferenca / item.maior.preco

/** Economia em reais, do maior para o menor; empate pela economia percentual e depois pelo id. */
export function compararPorEconomia(a: DiferencaPortal, b: DiferencaPortal): number {
  return (
    b.diferenca - a.diferenca || economiaPercentual(b) - economiaPercentual(a) || a.id.localeCompare(b.id)
  )
}

/**
 * Um produto por grupo, o de maior economia, já em ordem de economia. Grupo sem produto com
 * diferença não aparece, e o próximo ocupa o lugar dele.
 */
export function escolherCestaBasica(diferencas: readonly DiferencaPortal[]): DiferencaPortal[] {
  const porGrupo = new Map<string, DiferencaPortal>()
  for (const item of [...diferencas].sort(compararPorEconomia)) {
    const grupo = grupoDaCesta(item.nome)
    if (grupo && !porGrupo.has(grupo.id)) porGrupo.set(grupo.id, item)
  }
  return [...porGrupo.values()]
}
