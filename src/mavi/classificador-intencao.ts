import { normalizarTexto } from './base'
import { lerDesabafo } from './desabafo'
import { pedeForaDoMercado } from './fora-do-mercado'

// Camada de intenção: roda antes do parser de itens e diz o que a pessoa quis.
//
// Desenho aprovado pelo Sérgio para a Fase 3: `classificarIntencao` é o ponto de
// troca. Hoje ela é determinística, por padrões de texto; um classificador via
// LLM (Groq) poderá implementar a mesma função depois. Em qualquer versão, quem
// grava na lista continua sendo só a ferramenta determinística: esta camada
// classifica, nunca cria item.
//
// A versão atual só afirma 'papo'. O resto volta 'indefinido' e quem decide é o
// parser de regras, que já lê pergunta, comando e produto; repetir aqui as regras
// dele criaria duas fontes para a mesma decisão.

export const INTENCOES_MAVI = ['papo', 'pergunta', 'pedido_produto', 'comando_lista', 'indefinido'] as const
export type IntencaoMavi = (typeof INTENCOES_MAVI)[number]

export interface ClassificacaoIntencao {
  intencao: IntencaoMavi
  subtipo: string | null
}

const VOCE = '(?:voce|vc|tu)'
const CRIAR = '(?:criou|fez|programou|desenvolveu|inventou|construiu)'
const CRIADA = '(?:criad|feit|programad|desenvolvid|inventad)[oa]'
const SITE =
  '(?:(?:o|a|esse|essa|este|esta|d[oa]|desse|dessa|deste|desta) )?(?:site|mercavel|app|aplicativo|sistema|projeto|pagina|mavi|assistente|robo)'
const DONO = '(?:criador|dono|programador|desenvolvedor|responsavel|autor)a?'
/** "quem te criou mesmo?": o reforço no fim não muda a pergunta. */
const REFORCO = / (?:mesmo|mesma|afinal|entao|hein|ai|mavi|de verdade)$/
const ABERTURA = /^(?:(?:oi|ola|opa|mavi|mas|e|ue|nossa|entao|poxa|bom dia|boa tarde|boa noite)\s+)+(?=\S)/

// Só frase inteira: na dúvida entre papo e produto, o pipeline decide.
const PADROES_DE_PAPO: [subtipo: string, padrao: RegExp][] = [
  ['quem_criou', new RegExp(`^quem (?:foi que )?te ${CRIAR}$`)],
  ['quem_criou', new RegExp(`^quem (?:foi que )?${CRIAR} (?:${VOCE}|a mavi)$`)],
  [
    'quem_criou',
    /^quem (?:e|foi) (?:o |a )?(?:seu|sua|teu|tua) (?:criador|dono|programador|desenvolvedor)a?$/,
  ],
  ['quem_criou', new RegExp(`^quem (?:foi que )?${CRIAR} ${SITE}$`)],
  ['quem_criou', new RegExp(`^quem (?:e|foi|sao) (?:o |a |os )?${DONO} ${SITE}$`)],
  ['quem_criou', new RegExp(`^de quem (?:e|foi) ${SITE}$`)],
  ['quem_criou', new RegExp(`^(?:por quem )?${VOCE} foi ${CRIADA}(?: por quem)?$`)],
  ['reacao_nao_sabe', new RegExp(`^como (?:assim )?(?:${VOCE} )?nao sabe(?: nada| disso| isso)?$`)],
  ['reacao_nao_sabe', new RegExp(`^${VOCE} nao sabe(?: de)?(?: nada| disso| isso)?$`)],
  ['reacao_nao_sabe', /^nao sabe(?: de)? nada$/],
  [
    'quem_e_voce',
    new RegExp(
      `^${VOCE} e (?:um |uma )?(?:robo|bot|ia|inteligencia artificial|maquina|human[oa]|pessoa|real|de verdade)(?: mesmo| de verdade)?$`,
    ),
  ],
  ['quem_e_voce', new RegExp(`^(?:o )?que (?:e )?${VOCE}(?: e)?$`)],
  ['quem_e_voce', /^qual (?:e )?(?:o )?(?:seu|teu) nome$/],
]

export function classificarIntencao(mensagem: string): ClassificacaoIntencao {
  const texto = normalizarTexto(mensagem).replace(ABERTURA, '')
  const semReforco = texto.replace(REFORCO, '')
  const achado = PADROES_DE_PAPO.find(([, padrao]) => padrao.test(texto) || padrao.test(semReforco))
  const subtipo = achado?.[0] ?? (pedeForaDoMercado(texto) ? 'fora_do_mercado' : lerDesabafo(texto))
  return subtipo ? { intencao: 'papo', subtipo } : { intencao: 'indefinido', subtipo: null }
}
