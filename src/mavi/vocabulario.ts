import { normalizarTexto } from './base'

// Como a pessoa fala -> como o catálogo escreve. O lado direito foi conferido
// nos nomes reais de products.json. A ordem importa: expressão antes de palavra.

type Troca = [padrao: RegExp, nomeNoCatalogo: string]

const CARNES: Troca[] = [
  [/\b(vinas?|salsixas?|salchichas?)\b/g, 'salsicha'],
  [/\blingui(ss|c)inha\b/g, 'linguica fininha'],
  [/\blinguissas?\b/g, 'linguica'],
  [/\bfrgo\b/g, 'frango'],
  [/\bcontra file\b/g, 'contrafile'],
  [/\bcostelinha\b/g, 'costela suina'],
  [/\btulipas? de frango\b/g, 'meio da asa'],
]

const HORTIFRUTI: Troca[] = [
  [/\b(aipim|macaxeira)\b/g, 'mandioca'],
  [/\btomatinhos?\b/g, 'tomate'],
]

const LATICINIOS: Troca[] = [
  [/\b(mucarela|mussarella|muzarela|mozarela)\b/g, 'mussarela'],
  [/\bmortandela\b/g, 'mortadela'],
  [/^queijo branco$/g, 'queijo minas'],
  [/\bleite moca\b/g, 'leite condensado moca'],
  [/\b(iorgute|yogurte|iogute)s?\b/g, 'iogurte'],
]

const MERCEARIA: Troca[] = [
  [/\bbolachas?\b/g, 'biscoito'],
  [/\brecheadas?\b/g, 'recheado'],
  [/\barros\b/g, 'arroz'],
  [/\bfejao\b/g, 'feijao'],
  [/\bassucar\b/g, 'acucar'],
  [/\bcatchup\b/g, 'ketchup'],
  [/\bespaguetti\b/g, 'espaguete'],
  [/\bfarinha lactia\b/g, 'farinha lactea'],
  // Confusão clássica de grafia: "estrato de tomate" é o extrato.
  [/\bestrato\b/g, 'extrato'],
  // Sozinho é o lámen de pacote; "macarrão instantâneo" inclui espaguete de 500 g.
  [/^miojos?$/g, 'macarrao instantaneo lamen'],
]

const BEBIDAS: Troca[] = [
  [/\brefris?\b/g, 'refrigerante'],
  [/\b(brejas?|cervas?|cevas?)\b/g, 'cerveja'],
  [/\bsucos? (em|de) po\b/g, 'refresco em po'],
  [/\b(pinga)\b/g, 'cachaca'],
]

const LIMPEZA: Troca[] = [
  [/\bsabao (em|de) po\b/g, 'lava roupas em po'],
  [/\bsabao liquido\b/g, 'lava roupas liquido'],
  [/\b(detegente|deterjente)s?\b/g, 'detergente'],
  [/\bcandida\b/g, 'agua sanitaria'],
  [/\bbuchas?( de (lavar )?(louca|pia|cozinha))?\b/g, 'esponja'],
  [/\b(papel (igienico|ijienico)|papel de banheiro)\b/g, 'papel higienico'],
  [/\bsacos? de lixo\b/g, 'saco lixo'],
]

const HIGIENE: Troca[] = [
  [/\bpastas? de dentes?\b/g, 'creme dental'],
  [/\b(xampu|shampu|champu)\b/g, 'shampoo'],
  [/\bmodess?\b/g, 'absorvente'],
  [/\b(cotonetes?)\b/g, 'hastes flexiveis'],
  [/\bgilette\b/g, 'gillette'],
  [/\b(giletes?|prestobarba|laminas? de barbear)\b/g, 'aparelho barbear'],
  [/\bband aids?\b/g, 'curativo band aid'],
]

const PETS: Troca[] = [
  [/^saches? (?=whiskas|pedigree|friskies|champ)/g, 'racao '],
  [/\bcomida (de|do|da|pra|para) (cachorr[oa]s?|caes|cao|gat[oa]s?)\b/g, 'racao $2'],
  [/\bareia (de|do|da|pra|para) gat[oa]s?\b/g, 'areia'],
  [/\bcachorr[oa]s?\b(?! quente)/g, 'caes'],
]

const SINONIMOS: Troca[] = [
  ...CARNES,
  ...HORTIFRUTI,
  ...LATICINIOS,
  ...MERCEARIA,
  ...BEBIDAS,
  ...LIMPEZA,
  ...HIGIENE,
  ...PETS,
]

// Marca usada como nome do produto. Só vale quando ABRE o pedido: "nescau" é o
// achocolatado, mas "biscoito nescau" continua sendo biscoito.
const MARCA_QUE_VIROU_NOME: Record<string, string> = {
  nescau: 'achocolatado nescau',
  toddy: 'achocolatado toddy',
  maizena: 'amido maizena',
  nutella: 'creme avela nutella',
  miojo: 'macarrao instantaneo',
  lamen: 'macarrao lamen',
  qualy: 'margarina qualy',
  danone: 'iogurte danone',
  sucrilhos: 'cereal sucrilhos',
  mucilon: 'cereal mucilon',
  sazon: 'tempero sazon',
  doritos: 'salgadinho doritos',
  fandangos: 'salgadinho fandangos',
  tang: 'refresco tang',
  yakult: 'leite fermentado yakult',
  'coca cola': 'refrigerante coca cola',
  coca: 'refrigerante coca cola',
  guarana: 'refrigerante guarana',
  sprite: 'refrigerante sprite',
  fanta: 'refrigerante fanta',
  pepsi: 'refrigerante pepsi',
  qboa: 'agua sanitaria qboa',
  'q boa': 'agua sanitaria qboa',
  bombril: 'la de aco bombril',
  vanish: 'tira manchas vanish',
  'pinho sol': 'desinfetante pinho sol',
}

const MARCAS_POR_TAMANHO = Object.keys(MARCA_QUE_VIROU_NOME).sort((a, b) => b.length - a.length)

export function aplicarSinonimos(termo: string): string {
  let texto = normalizarTexto(termo)
  for (const [padrao, nome] of SINONIMOS) texto = texto.replace(padrao, nome)
  texto = texto.trim().replace(/\s+/g, ' ')
  for (const marca of MARCAS_POR_TAMANHO) {
    const achada = texto.match(new RegExp(`^${marca}s?(?= |$)`))
    if (achada) return `${MARCA_QUE_VIROU_NOME[marca]}${texto.slice(achada[0].length)}`
  }
  return texto
}

// O catálogo só tem estes itens como sabor, tempero, conserva ou salgadinho.
// Pedido sozinho ("alho", "1kg de cebola") quer o fresco: se não há fresco,
// fica não encontrado com alternativas, nunca trocado em silêncio.
const FRESCOS = new Set(
  (
    'abacate abacaxi abobora abobrinha alface alho banana batata berinjela beterraba cebola cenoura chuchu ' +
    'couve goiaba kiwi laranja limao maca mamao manga maracuja melancia melao morango pepino pera pimentao ' +
    'repolho rucula tomate uva'
  ).split(' '),
)

export const TIPO_DOS_FRESCOS = 'frutas-e-legumes'

export function ehFresco(palavra: string): boolean {
  return FRESCOS.has(palavra) || FRESCOS.has(palavra.replace(/s$/, ''))
}

/** Conservação e embalagem que o nome do catálogo nem sempre repete. */
export const PALAVRAS_DISPENSAVEIS = new Set(
  'congelado congelada gelado gelada lavar em lata latinha'.split(' '),
)

export const TERMOS_CONHECIDOS: string[] = (
  'arroz,feijao,cafe,leite,cerveja,refrigerante,carvao,picanha,carne,frango,ovos,fralda,detergente,' +
  'papel higienico,acucar,oleo,macarrao,queijo,presunto,manteiga,pao,banana,tomate,cebola,batata,sabao,' +
  'amaciante,shampoo,sabonete,racao,biscoito,bolacha,chocolate,agua mineral'
).split(',')

const PADROES_CONHECIDOS = TERMOS_CONHECIDOS.map((termo) => new RegExp(`\\b${termo}s?\\b`))

export function temTermoConhecido(texto: string): boolean {
  return PADROES_CONHECIDOS.some((padrao) => padrao.test(texto))
}

// Hiperônimo de categoria: a palavra nomeia uma família inteira e a base só
// tem produtos específicos dela. Escolher um em silêncio troca o pedido:
// "peixe" virando kani-kama (que é surimi, não o peixe genérico da pessoa).
export const TERMOS_AMPLIOS = new Set(['peixe', 'bolacha'])

export function ehTermoAmplio(termo: string): boolean {
  return TERMOS_AMPLIOS.has(normalizarTexto(termo))
}
