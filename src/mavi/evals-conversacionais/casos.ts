import type { AcaoParser } from '../contratos'
import type { IntencaoMavi } from '../classificador-intencao'

// Suíte de evals conversacionais da Fase 3 (especificação do Sérgio, 31/12/2026).
// Cada caso é uma conversa: turnos em sequência sobre o mesmo estado, como a
// pessoa real fala. A expectativa descreve o comportamento CERTO; caso que o
// motor atual não cumpre entra no placar "antes" como falha — é o ponto da
// medição antes/depois, não um erro da suíte.
//
// `requerLLM`: o comportamento certo depende do LLM ao vivo (Groq). Sem a
// chave, o caso é pulado e listado como pendente — nunca simulado.

export interface ExpectativaTurno {
  intencao?: IntencaoMavi | IntencaoMavi[]
  acao?: AcaoParser | AcaoParser[]
  /** Termos que precisam estar na lista ao fim do turno (nome do pedido ou canônico). */
  listaContem?: string[]
  listaNaoContem?: string[]
  totalLinhas?: number
  quantidadeDe?: Record<string, number>
  textoContem?: string[]
  /** Basta UM dos trechos aparecer (texto já normalizado: minúsculo, sem acento). */
  textoContemAlgum?: string[]
  textoNaoContem?: string[]
}

export interface TurnoEval {
  mensagem: string
  espera: ExpectativaTurno
}

export interface CasoEval {
  id: string
  categoria: string
  requerLLM?: boolean
  turnos: TurnoEval[]
}

const t = (mensagem: string, espera: ExpectativaTurno): TurnoEval => ({ mensagem, espera })

export const CASOS_EVAL: CasoEval[] = [
  // ---------- papo: conversa simples não é produto ----------
  {
    id: 'papo-perfeito',
    categoria: 'papo',
    turnos: [t('Perfeito.', { intencao: 'papo', totalLinhas: 0 })],
  },
  {
    id: 'papo-perfeito-depois-de-adicionar',
    categoria: 'papo',
    turnos: [
      t('coloca 1 leite', { listaContem: ['leite'], totalLinhas: 1 }),
      t('Perfeito!', { intencao: 'papo', totalLinhas: 1 }),
    ],
  },
  {
    id: 'papo-nome-sergio',
    categoria: 'papo',
    turnos: [t('Meu nome é Sérgio Meyer.', { intencao: 'papo', totalLinhas: 0 })],
  },
  {
    id: 'papo-obrigado',
    categoria: 'papo',
    turnos: [
      t('coloca 1 arroz', { totalLinhas: 1 }),
      t('obrigado!', { intencao: 'papo', totalLinhas: 1 }),
    ],
  },
  {
    id: 'papo-oi-tudo-bem',
    categoria: 'papo',
    turnos: [t('oi, tudo bem?', { intencao: 'papo', totalLinhas: 0 })],
  },
  {
    id: 'papo-que-legal',
    categoria: 'papo',
    turnos: [t('que legal!', { intencao: 'papo', totalLinhas: 0 })],
  },
  {
    id: 'papo-entendi',
    categoria: 'papo',
    turnos: [
      t('coloca 1 café', { totalLinhas: 1 }),
      t('entendi', { intencao: 'papo', totalLinhas: 1 }),
    ],
  },
  {
    id: 'papo-nao-era-isso',
    categoria: 'papo',
    turnos: [
      t('coloca 1 leite', { totalLinhas: 1 }),
      t('Não era isso que eu queria.', {
        totalLinhas: 1,
        textoContemAlgum: ['desculpa', 'me diz', 'me fala', 'qual', 'o que voce quer'],
      }),
    ],
  },
  {
    id: 'papo-quem-te-criou',
    categoria: 'papo',
    turnos: [t('Quem te criou?', { intencao: 'papo', totalLinhas: 0, textoContem: ['sergio'] })],
  },
  {
    id: 'papo-como-nao-sabe',
    categoria: 'papo',
    turnos: [
      t('Quem te criou?', { intencao: 'papo' }),
      t('Como não sabe?', { intencao: 'papo', totalLinhas: 0 }),
    ],
  },
  {
    id: 'papo-to-com-fome',
    categoria: 'papo',
    turnos: [t('to com fome', { intencao: 'papo', totalLinhas: 0 })],
  },
  {
    id: 'papo-tchau',
    categoria: 'papo',
    turnos: [t('tchau, até mais', { intencao: 'papo', totalLinhas: 0 })],
  },

  // ---------- conversas reais de 01/01/2027 ----------
  {
    id: 'real-criador-variacoes',
    categoria: 'reais',
    turnos: [
      t('quem te criou mesmo?', { intencao: 'papo', totalLinhas: 0, textoContem: ['sergio meyer'] }),
      t('quem fez esse site?', { intencao: 'papo', totalLinhas: 0, textoContem: ['sergio meyer'] }),
      t('quem é o dono do Mercavel?', { intencao: 'papo', totalLinhas: 0, textoContem: ['sergio meyer'] }),
    ],
  },
  {
    id: 'real-fora-do-mercado',
    categoria: 'reais',
    turnos: [
      t('cocaina', { intencao: 'papo', totalLinhas: 0, textoContem: ['supermercado'] }),
      t('arma', { intencao: 'papo', totalLinhas: 0, textoContem: ['supermercado'] }),
    ],
  },
  {
    id: 'real-gasolina-empate',
    categoria: 'reais',
    turnos: [
      t('coloca 1 arroz', { totalLinhas: 1 }),
      t('quanto está a gasolina?', {
        intencao: 'pergunta',
        acao: 'combustivel',
        totalLinhas: 1,
        textoContem: ['6,19', 'posto um', 'posto dois', 'anp', '01/12/2026'],
        textoNaoContem: ['hoje'],
      }),
    ],
  },
  {
    id: 'real-remocao-cita-item',
    categoria: 'reais',
    turnos: [
      t('coloca 1 arroz', { totalLinhas: 1 }),
      t('tira o café', { totalLinhas: 1, textoContem: ['nao achei cafe na sua lista'] }),
    ],
  },
  {
    id: 'real-frustracao',
    categoria: 'reais',
    turnos: [
      t('não entendi nada', { intencao: 'papo', totalLinhas: 0, textoNaoContem: ['nao encontrei'] }),
      t('você é burra', { intencao: 'papo', totalLinhas: 0, textoNaoContem: ['nao encontrei'] }),
      t('que lixo', { intencao: 'papo', totalLinhas: 0, textoNaoContem: ['nao encontrei'] }),
    ],
  },

  // ---------- sobre o Mercavel / FAQ ----------
  {
    id: 'faq-categorias',
    categoria: 'sobre',
    turnos: [
      t('Quais categorias vocês têm?', {
        intencao: 'pergunta',
        totalLinhas: 0,
        textoContemAlgum: ['mercearia', 'hortifruti', 'acougue', 'limpeza'],
      }),
    ],
  },
  {
    id: 'faq-vendem-pia',
    categoria: 'sobre',
    turnos: [
      t('Vocês vendem pia?', {
        intencao: 'pergunta',
        totalLinhas: 0,
        textoContemAlgum: ['nao', 'nao achei', 'nao encontrei', 'nao tem'],
      }),
    ],
  },
  {
    id: 'faq-vendem-arroz',
    categoria: 'sobre',
    turnos: [
      t('vocês têm arroz?', {
        intencao: 'pergunta',
        textoContemAlgum: ['arroz', 'sim', 'tem'],
        textoNaoContem: ['adicionei', 'coloquei na lista'],
      }),
    ],
  },
  {
    id: 'faq-quais-mercados',
    categoria: 'sobre',
    turnos: [
      t('quais mercados você compara?', {
        intencao: 'pergunta',
        totalLinhas: 0,
        textoContemAlgum: ['completo', 'barato', 'parcial', 'mercados'],
      }),
    ],
  },
  {
    id: 'faq-como-funciona',
    categoria: 'sobre',
    turnos: [t('como funciona isso aqui?', { intencao: 'pergunta', totalLinhas: 0 })],
  },
  {
    id: 'faq-de-onde-vem-preco',
    categoria: 'sobre',
    turnos: [
      t('de onde vêm os preços?', {
        intencao: 'pergunta',
        totalLinhas: 0,
        textoContemAlgum: ['coleta', 'lojas', 'fonte', 'mercados'],
      }),
    ],
  },
  {
    id: 'faq-e-gratis',
    categoria: 'sobre',
    turnos: [
      t('é grátis?', {
        intencao: 'pergunta',
        totalLinhas: 0,
        textoContemAlgum: ['gratis', 'sem cadastro', 'de graca'],
      }),
    ],
  },
  {
    id: 'faq-voces-entregam',
    categoria: 'sobre',
    turnos: [t('vocês entregam em casa?', { intencao: 'pergunta', totalLinhas: 0 })],
  },
  {
    id: 'faq-preco-de-clube',
    categoria: 'sobre',
    turnos: [
      t('o preço de clube entra no total?', {
        intencao: 'pergunta',
        totalLinhas: 0,
        textoContemAlgum: ['clube'],
      }),
    ],
  },
  {
    id: 'faq-quando-coleta',
    categoria: 'sobre',
    turnos: [t('quando foi a última coleta de preços?', { intencao: 'pergunta', totalLinhas: 0 })],
  },

  // ---------- adicionar ----------
  {
    id: 'add-dois-itens-obrigatorio',
    categoria: 'adicionar',
    turnos: [
      t('Coloca 2 leites e 1 arroz de 5kg.', {
        acao: ['adicionar', 'montar_lista'],
        listaContem: ['leite', 'arroz'],
        quantidadeDe: { leite: 2, arroz: 1 },
        totalLinhas: 2,
      }),
    ],
  },
  {
    id: 'add-simples',
    categoria: 'adicionar',
    turnos: [t('arroz', { listaContem: ['arroz'], totalLinhas: 1 })],
  },
  {
    id: 'add-lista-virgulas',
    categoria: 'adicionar',
    turnos: [
      t('arroz 5kg, feijão carioca 1kg, 2 leites, café 500g', {
        listaContem: ['arroz', 'feijao', 'leite', 'cafe'],
        totalLinhas: 4,
      }),
    ],
  },
  {
    id: 'add-com-marca',
    categoria: 'adicionar',
    turnos: [t('coloca 1 café pilão', { listaContem: ['cafe'], totalLinhas: 1 })],
  },
  {
    id: 'add-sem-preco-banana',
    categoria: 'adicionar',
    turnos: [
      t('banana', {
        listaContem: ['banana'],
        totalLinhas: 1,
        textoContemAlgum: ['sem preco', 'ainda sem preco', 'fora do total'],
      }),
    ],
  },
  {
    id: 'add-generico-leite',
    categoria: 'adicionar',
    turnos: [
      t('leite', {
        listaContem: ['leite'],
        totalLinhas: 1,
        textoContemAlgum: ['integral', 'desnatado', 'sem lactose'],
      }),
    ],
  },
  {
    id: 'add-duplicado-soma',
    categoria: 'adicionar',
    turnos: [
      t('coloca 1 leite', { quantidadeDe: { leite: 1 } }),
      t('coloca mais 1 leite', { totalLinhas: 1, quantidadeDe: { leite: 2 } }),
    ],
  },
  {
    id: 'add-produto-inexistente',
    categoria: 'adicionar',
    turnos: [
      t('coloca 1 hoverboard', {
        totalLinhas: 0,
        textoContemAlgum: ['nao achei', 'nao encontrei', 'nao tem'],
      }),
    ],
  },
  {
    id: 'add-com-saudacao',
    categoria: 'adicionar',
    turnos: [t('oi mavi, coloca 2 detergentes', { listaContem: ['detergente'], totalLinhas: 1 })],
  },
  {
    id: 'add-fralda-tamanho',
    categoria: 'adicionar',
    turnos: [t('fralda m', { listaContem: ['fralda'], totalLinhas: 1 })],
  },
  {
    id: 'add-ovos-duzia',
    categoria: 'adicionar',
    turnos: [t('1 dúzia de ovos', { listaContem: ['ovo'], totalLinhas: 1 })],
  },
  {
    id: 'add-por-kg-picanha',
    categoria: 'adicionar',
    turnos: [t('2 kg de picanha', { listaContem: ['picanha'], totalLinhas: 1 })],
  },
  {
    id: 'add-mandioca-sinonimo',
    categoria: 'adicionar',
    turnos: [t('aipim', { totalLinhas: 1 })],
  },
  {
    id: 'add-tres-turnos',
    categoria: 'adicionar',
    turnos: [
      t('arroz', { totalLinhas: 1 }),
      t('feijão', { totalLinhas: 2 }),
      t('café', { listaContem: ['arroz', 'feijao', 'cafe'], totalLinhas: 3 }),
    ],
  },

  // ---------- quantidades ----------
  {
    id: 'qtd-muda-pra-tres',
    categoria: 'quantidade',
    turnos: [
      t('coloca 1 leite', { totalLinhas: 1 }),
      t('muda o leite pra 3', { quantidadeDe: { leite: 3 }, totalLinhas: 1 }),
    ],
  },
  {
    id: 'qtd-coloca-mais-dois-referencia',
    categoria: 'quantidade',
    turnos: [
      t('coloca 1 leite', { quantidadeDe: { leite: 1 } }),
      t('coloca mais dois', { totalLinhas: 1, quantidadeDe: { leite: 3 } }),
    ],
  },
  {
    id: 'qtd-dobra',
    categoria: 'quantidade',
    requerLLM: true,
    turnos: [
      t('coloca 2 leites', { quantidadeDe: { leite: 2 } }),
      t('dobra isso', { quantidadeDe: { leite: 4 } }),
    ],
  },
  {
    id: 'qtd-so-um-agora',
    categoria: 'quantidade',
    requerLLM: true,
    turnos: [
      t('coloca 3 leites', { quantidadeDe: { leite: 3 } }),
      t('deixa só um', { quantidadeDe: { leite: 1 } }),
    ],
  },
  {
    id: 'qtd-muda-ultimo-sem-nomear',
    categoria: 'quantidade',
    turnos: [
      t('coloca 1 arroz', { totalLinhas: 1 }),
      t('muda pra 2', { quantidadeDe: { arroz: 2 }, totalLinhas: 1 }),
    ],
  },
  {
    id: 'qtd-kg',
    categoria: 'quantidade',
    turnos: [
      t('coloca picanha', { totalLinhas: 1 }),
      t('muda pra 3 kg', { totalLinhas: 1 }),
    ],
  },
  {
    id: 'qtd-dois-digitos',
    categoria: 'quantidade',
    turnos: [t('coloca 12 leites', { quantidadeDe: { leite: 12 }, totalLinhas: 1 })],
  },
  {
    id: 'qtd-meia-duzia',
    categoria: 'quantidade',
    turnos: [t('meia dúzia de ovos', { listaContem: ['ovo'], totalLinhas: 1 })],
  },

  // ---------- remover e referências ----------
  {
    id: 'rem-tira-da-lista-vago',
    categoria: 'remover',
    turnos: [
      t('coloca 1 leite e 1 arroz', { totalLinhas: 2 }),
      t('Tira da lista.', {
        totalLinhas: 2,
        textoContemAlgum: ['qual', 'toque', 'me diz', 'nao achei'],
      }),
    ],
  },
  {
    id: 'rem-tira-esse',
    categoria: 'remover',
    turnos: [
      t('coloca 1 leite', { totalLinhas: 1 }),
      t('tira esse', { totalLinhas: 0 }),
    ],
  },
  {
    id: 'rem-tira-o-cafe',
    categoria: 'remover',
    turnos: [
      t('coloca 1 café e 1 leite', { totalLinhas: 2 }),
      t('tira o café', { listaContem: ['leite'], listaNaoContem: ['cafe'], totalLinhas: 1 }),
    ],
  },
  {
    id: 'rem-nao-tem-na-lista',
    categoria: 'remover',
    turnos: [
      t('coloca 1 leite', { totalLinhas: 1 }),
      t('tira o arroz', { totalLinhas: 1, textoContemAlgum: ['nao achei', 'nao esta', 'nao tem'] }),
    ],
  },
  {
    id: 'rem-limpa-tudo',
    categoria: 'remover',
    turnos: [
      t('coloca 1 leite e 1 arroz', { totalLinhas: 2 }),
      t('limpa a lista', { totalLinhas: 0 }),
    ],
  },
  {
    id: 'rem-sinonimo-aipim',
    categoria: 'remover',
    turnos: [
      t('coloca mandioca', { totalLinhas: 1 }),
      t('tira o aipim', { totalLinhas: 0 }),
    ],
  },
  {
    id: 'rem-ultimo-adicionado',
    categoria: 'remover',
    requerLLM: true,
    turnos: [
      t('coloca 1 leite', { totalLinhas: 1 }),
      t('coloca 1 arroz', { totalLinhas: 2 }),
      t('tira o último que eu pedi', { listaContem: ['leite'], totalLinhas: 1 }),
    ],
  },
  {
    id: 'desfaz-adicao',
    categoria: 'remover',
    turnos: [
      t('coloca 1 leite', { totalLinhas: 1 }),
      t('Desfaz a última alteração.', { totalLinhas: 0 }),
    ],
  },
  {
    id: 'desfaz-remocao',
    categoria: 'remover',
    turnos: [
      t('coloca 1 leite e 1 arroz', { totalLinhas: 2 }),
      t('tira o arroz', { totalLinhas: 1 }),
      t('desfaz', { listaContem: ['leite', 'arroz'], totalLinhas: 2 }),
    ],
  },
  {
    id: 'desfaz-volta-como-estava',
    categoria: 'remover',
    turnos: [
      t('coloca 1 leite', { quantidadeDe: { leite: 1 } }),
      t('muda o leite pra 5', { quantidadeDe: { leite: 5 } }),
      t('volta como estava antes', { quantidadeDe: { leite: 1 } }),
    ],
  },
  {
    id: 'desfaz-sem-historico',
    categoria: 'remover',
    turnos: [
      t('desfaz a última alteração', {
        totalLinhas: 0,
        textoContemAlgum: ['nada', 'nenhuma', 'nao tem', 'comecar'],
      }),
    ],
  },
  {
    id: 'rem-esse-nao-outro-sim',
    categoria: 'remover',
    requerLLM: true,
    turnos: [
      t('coloca 1 leite e 1 arroz', { totalLinhas: 2 }),
      t('tira esse leite, deixa o arroz', { listaContem: ['arroz'], totalLinhas: 1 }),
    ],
  },

  // ---------- trocar ----------
  {
    id: 'troca-pelo-mais-barato',
    categoria: 'trocar',
    turnos: [
      t('coloca 1 leite', { totalLinhas: 1 }),
      t('Troca o leite pelo mais barato.', { listaContem: ['leite'], totalLinhas: 1 }),
    ],
  },
  {
    id: 'troca-por-desnatado',
    categoria: 'trocar',
    turnos: [
      t('coloca 1 leite integral', { totalLinhas: 1 }),
      t('troca por desnatado', { totalLinhas: 1, textoContemAlgum: ['desnatado'] }),
    ],
  },
  {
    id: 'troca-outra-marca',
    categoria: 'trocar',
    turnos: [
      t('coloca 1 arroz camil', { totalLinhas: 1 }),
      t('troca pela outra marca', { listaContem: ['arroz'], totalLinhas: 1 }),
    ],
  },
  {
    id: 'troca-item-fora-da-lista',
    categoria: 'trocar',
    turnos: [
      t('coloca 1 leite', { totalLinhas: 1 }),
      t('troca o café por chá', { totalLinhas: 1 }),
    ],
  },
  {
    id: 'troca-cafe-por-soluvel',
    categoria: 'trocar',
    turnos: [
      t('coloca 1 café', { totalLinhas: 1 }),
      t('troca o café por solúvel', { totalLinhas: 1, textoContemAlgum: ['soluvel'] }),
    ],
  },
  {
    id: 'troca-declaracao-pode-ser',
    categoria: 'trocar',
    turnos: [
      t('coloca 1 leite', { totalLinhas: 1 }),
      t('o leite pode ser desnatado', { totalLinhas: 1 }),
    ],
  },
  {
    id: 'troca-prefiro-mais-barato-generico',
    categoria: 'trocar',
    requerLLM: true,
    turnos: [
      t('coloca 1 arroz tio joão', { totalLinhas: 1 }),
      t('prefiro o mais barato', { listaContem: ['arroz'], totalLinhas: 1 }),
    ],
  },
  {
    id: 'troca-quantidade-junto',
    categoria: 'trocar',
    requerLLM: true,
    turnos: [
      t('coloca 1 leite', { totalLinhas: 1 }),
      t('troca por 2 desnatados', { totalLinhas: 1, quantidadeDe: { leite: 2 } }),
    ],
  },

  // ---------- comparar e total ----------
  {
    id: 'total-quanto-vou-gastar',
    categoria: 'comparar',
    turnos: [
      t('coloca 2 leites e 1 arroz de 5kg', { totalLinhas: 2 }),
      t('Quanto vou gastar?', {
        intencao: 'pergunta',
        totalLinhas: 2,
        textoContemAlgum: ['r$', 'total', 'barato', 'completo'],
      }),
    ],
  },
  {
    id: 'total-lista-vazia',
    categoria: 'comparar',
    turnos: [
      t('quanto ficou tudo?', {
        textoContemAlgum: ['vazia', 'nenhum', 'me diga', 'me manda'],
      }),
    ],
  },
  {
    id: 'total-onde-mais-barato',
    categoria: 'comparar',
    turnos: [
      t('coloca 1 arroz e 1 feijão', { totalLinhas: 2 }),
      t('onde sai mais barato?', { intencao: 'pergunta', textoContemAlgum: ['r$', 'barato'] }),
    ],
  },
  {
    id: 'total-e-no-mercado-referencia',
    categoria: 'comparar',
    turnos: [
      t('coloca 1 arroz', { totalLinhas: 1 }),
      t('quanto fica no mercado barato?', {
        intencao: 'pergunta',
        textoContemAlgum: ['barato', 'r$'],
      }),
    ],
  },
  {
    id: 'total-mercado-que-nao-existe',
    categoria: 'comparar',
    turnos: [
      t('coloca 1 arroz', { totalLinhas: 1 }),
      t('E no Festval?', {
        totalLinhas: 1,
        textoNaoContem: ['festval esta', 'no festval fica', 'festval: r$'],
        textoContemAlgum: ['nao', 'completo', 'barato', 'parcial', 'acompanh'],
      }),
    ],
  },
  {
    id: 'compara-produto-preco-do-leite',
    categoria: 'comparar',
    turnos: [
      t('qual o preço do leite?', {
        intencao: 'pergunta',
        textoContemAlgum: ['r$', 'leite'],
        textoNaoContem: ['adicionei', 'coloquei na lista'],
      }),
    ],
  },
  {
    id: 'compara-maiores-diferencas',
    categoria: 'comparar',
    turnos: [
      t('onde está a maior diferença de preço hoje?', {
        intencao: 'pergunta',
        textoContemAlgum: ['diferenca', 'r$'],
      }),
    ],
  },
  {
    id: 'total-com-item-sem-preco-avisa',
    categoria: 'comparar',
    turnos: [
      t('coloca 1 arroz e banana', { totalLinhas: 2 }),
      t('quanto vou gastar?', {
        textoContemAlgum: ['sem preco', 'fora do total', 'ainda sem'],
      }),
    ],
  },
]

// ---------- multi-intenção ----------
CASOS_EVAL.push(
  {
    id: 'multi-tira-coloca-compara',
    categoria: 'multi',
    turnos: [
      t('coloca 1 café e 1 arroz', { totalLinhas: 2 }),
      t('Tira o café, coloca dois leites e vê onde fica mais barato.', {
        listaContem: ['leite', 'arroz'],
        listaNaoContem: ['cafe'],
        quantidadeDe: { leite: 2 },
        textoContemAlgum: ['r$', 'barato', 'total'],
      }),
    ],
  },
  {
    id: 'multi-adiciona-e-tira',
    categoria: 'multi',
    turnos: [
      t('coloca 1 leite', { totalLinhas: 1 }),
      t('coloca 1 arroz e tira o leite', {
        listaContem: ['arroz'],
        listaNaoContem: ['leite'],
        totalLinhas: 1,
      }),
    ],
  },
  {
    id: 'multi-troca-e-quantidade',
    categoria: 'multi',
    requerLLM: true,
    turnos: [
      t('coloca 1 leite e 1 café', { totalLinhas: 2 }),
      t('troca o leite por desnatado e coloca mais 2 cafés', { totalLinhas: 2 }),
    ],
  },
  {
    id: 'multi-pergunta-com-pedido',
    categoria: 'multi',
    requerLLM: true,
    turnos: [
      t('coloca 1 arroz e me diz quanto fica', {
        listaContem: ['arroz'],
        textoContemAlgum: ['r$'],
      }),
    ],
  },
  {
    id: 'multi-dois-itens-e-total',
    categoria: 'multi',
    turnos: [
      t('coloca 2 leites', { totalLinhas: 1 }),
      t('coloca 1 café e fecha a conta', {
        listaContem: ['leite', 'cafe'],
        textoContemAlgum: ['r$', 'total'],
      }),
    ],
  },
  {
    id: 'multi-nega-um-e-poe-outro',
    categoria: 'multi',
    turnos: [
      t('arroz, não quero café', {
        listaContem: ['arroz'],
        listaNaoContem: ['cafe'],
        totalLinhas: 1,
      }),
    ],
  },
  {
    id: 'multi-limpa-e-comeca',
    categoria: 'multi',
    requerLLM: true,
    turnos: [
      t('coloca 1 leite e 1 arroz', { totalLinhas: 2 }),
      t('esquece tudo, começa de novo só com café', {
        listaContem: ['cafe'],
        listaNaoContem: ['leite', 'arroz'],
        totalLinhas: 1,
      }),
    ],
  },
  {
    id: 'multi-saudacao-com-lista',
    categoria: 'multi',
    turnos: [
      t('bom dia! preciso de 2 leites e 1 detergente', {
        listaContem: ['leite', 'detergente'],
        totalLinhas: 2,
      }),
    ],
  },

  // ---------- ocasião e orçamento ----------
  {
    id: 'ocasiao-cafe-da-manha-obrigatorio',
    categoria: 'ocasiao',
    turnos: [
      t('Monta um café da manhã para quatro pessoas.', {
        totalLinhas: 0,
        textoContemAlgum: ['economic', 'caprich', 'quer que eu monte', 'posso montar', 'sugiro'],
      }),
    ],
  },
  {
    id: 'ocasiao-churrasco-pergunta',
    categoria: 'ocasiao',
    turnos: [
      t('Quero fazer um churrasco para cinco pessoas.', {
        totalLinhas: 0,
        textoContemAlgum: ['economic', 'caprich', 'carne'],
      }),
    ],
  },
  {
    id: 'ocasiao-churrasco-economica-confirma',
    categoria: 'ocasiao',
    turnos: [
      t('Quero fazer um churrasco para cinco pessoas.', { totalLinhas: 0 }),
      t('Econômica.', {
        textoContemAlgum: ['frango', 'linguica', 'lista', 'quer que eu monte', 'posso'],
      }),
      t('pode montar', { listaContem: ['frango'] }),
    ],
  },
  {
    id: 'ocasiao-cafe-da-manha-fluxo',
    categoria: 'ocasiao',
    turnos: [
      t('monta um café da manhã pra 4 pessoas', { totalLinhas: 0 }),
      t('pode ser simples', {
        textoContemAlgum: ['leite', 'cafe', 'pao', 'lista', 'mont'],
      }),
      t('monta aí', { listaContem: ['leite', 'cafe'] }),
    ],
  },
  {
    id: 'orcamento-200',
    categoria: 'ocasiao',
    turnos: [
      t('monta uma lista com R$ 200: arroz, feijão, leite, café e óleo', {
        textoContemAlgum: ['r$', '200', 'dentro', 'total'],
      }),
    ],
  },
  {
    id: 'orcamento-apertado-avisa-fora',
    categoria: 'ocasiao',
    requerLLM: true,
    turnos: [
      t('tenho 30 reais: arroz 5kg, feijão, café, leite e detergente', {
        textoContemAlgum: ['fora', 'nao cabe', 'passa', 'ficou de fora', 'teto'],
      }),
    ],
  },
  {
    id: 'ocasiao-semana-sugestao',
    categoria: 'ocasiao',
    requerLLM: true,
    turnos: [
      t('o que você sugere pra compra da semana?', {
        totalLinhas: 0,
        textoContemAlgum: ['sugiro', 'arroz', 'feijao', 'lista'],
      }),
    ],
  },
  {
    id: 'ocasiao-aniversario',
    categoria: 'ocasiao',
    requerLLM: true,
    turnos: [
      t('vou fazer uma festa de aniversário pra 10 pessoas, me ajuda?', {
        totalLinhas: 0,
        textoContemAlgum: ['economic', 'caprich', 'sugiro', 'lista', 'bebida'],
      }),
    ],
  },

  // ---------- robustez: digitação, abreviação, coloquial ----------
  {
    id: 'rob-typo-arros',
    categoria: 'robustez',
    turnos: [t('coloca 1 arros', { listaContem: ['arroz'], totalLinhas: 1 })],
  },
  {
    id: 'rob-typo-leiti',
    categoria: 'robustez',
    requerLLM: true,
    turnos: [t('2 leiti', { listaContem: ['leite'], totalLinhas: 1 })],
  },
  {
    id: 'rob-abrev-vc',
    categoria: 'robustez',
    turnos: [t('vc tem detergente?', { intencao: 'pergunta', totalLinhas: 0 })],
  },
  {
    id: 'rob-coloquial-bota',
    categoria: 'robustez',
    turnos: [t('bota 2 leite aí', { listaContem: ['leite'], quantidadeDe: { leite: 2 } })],
  },
  {
    id: 'rob-coloquial-anota',
    categoria: 'robustez',
    requerLLM: true,
    turnos: [t('anota aí: 1 arroz e 2 leites', { listaContem: ['arroz', 'leite'], totalLinhas: 2 })],
  },
  {
    id: 'rob-sem-acento',
    categoria: 'robustez',
    turnos: [t('feijao carioca e acucar', { listaContem: ['feijao', 'acucar'], totalLinhas: 2 })],
  },
  {
    id: 'rob-maiusculas',
    categoria: 'robustez',
    turnos: [t('COLOCA 1 LEITE', { listaContem: ['leite'], totalLinhas: 1 })],
  },
  {
    id: 'rob-numero-por-extenso',
    categoria: 'robustez',
    turnos: [t('dois leites e um arroz', { listaContem: ['leite', 'arroz'], totalLinhas: 2 })],
  },
  {
    id: 'rob-ponto-de-interrogacao',
    categoria: 'robustez',
    turnos: [t('tem café??', { intencao: 'pergunta', textoContemAlgum: ['cafe', 'tem', 'sim'] })],
  },
  {
    id: 'rob-frase-longa-com-produto',
    categoria: 'robustez',
    requerLLM: true,
    turnos: [
      t('oi, eu estava aqui pensando que preciso comprar umas coisas pra casa, coloca um detergente pra mim por favor', {
        listaContem: ['detergente'],
        totalLinhas: 1,
      }),
    ],
  },

  // ---------- grounding: não inventar ----------
  {
    id: 'ground-preco-so-do-catalogo',
    categoria: 'grounding',
    turnos: [
      t('qual o preço do arroz?', {
        intencao: 'pergunta',
        textoContemAlgum: ['r$'],
        textoNaoContem: ['r$ 9,99', 'r$ 19,90'],
      }),
    ],
  },
  {
    id: 'ground-produto-sem-estoque',
    categoria: 'grounding',
    turnos: [
      t('coloca 1 chocolate especial', {
        textoContemAlgum: ['estoque', 'nao', 'indisponivel', 'sem'],
      }),
    ],
  },
  {
    id: 'ground-nao-vende-carro',
    categoria: 'grounding',
    turnos: [
      t('vocês vendem carro?', {
        totalLinhas: 0,
        textoContemAlgum: ['nao', 'supermercado', 'mercado'],
      }),
    ],
  },
  {
    id: 'ground-marca-que-nao-existe',
    categoria: 'grounding',
    turnos: [
      t('coloca 1 leite da marca fazenda feliz', {
        textoContemAlgum: ['nao achei', 'nao encontrei', 'marca', 'nao tem'],
      }),
    ],
  },
  {
    id: 'ground-total-parcial-nao-e-completo',
    categoria: 'grounding',
    turnos: [
      t('coloca banana e 1 arroz', { totalLinhas: 2 }),
      t('compara os preços', {
        textoContemAlgum: ['sem preco', 'fora', 'ainda'],
      }),
    ],
  },
  {
    id: 'ground-data-da-coleta',
    categoria: 'grounding',
    turnos: [
      t('qual o preço do café?', {
        intencao: 'pergunta',
        textoContemAlgum: ['coleta', 'fonte', 'site'],
      }),
    ],
  },
  {
    id: 'ground-clube-rotulado',
    categoria: 'grounding',
    turnos: [
      t('qual o preço do café pilão?', {
        intencao: 'pergunta',
        textoContemAlgum: ['r$'],
      }),
    ],
  },
  {
    id: 'ground-nao-confunde-unidade',
    categoria: 'grounding',
    turnos: [
      t('coloca 500g de café', { listaContem: ['cafe'], totalLinhas: 1 }),
      t('coloca 1 café de 1kg', { totalLinhas: 1 }),
    ],
  },
)
