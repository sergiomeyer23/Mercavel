// Identidade visual das três verticais do site.
//
// Mercavel (supermercados) não muda: continua navy #0B1B2A + verde #2FBF71
// (as escalas `tinta` e `marca` do tailwind.config.js).
//
// BombaVel (combustível) — verde e amarelo da Petrobras + azul e amarelo do
// Ipiranga, a pedido do Gabriel. NADA de laranja/âmbar aqui: o verde é o
// #009444 da Petrobras, o amarelo é o #FFCC00 (Petrobras e Ipiranga) e o azul
// é o #0057B8 do Ipiranga. A escala `bomba` (verde) e as chaves `amarelo` e
// `azul` vivem no tailwind.config.js, no mesmo padrão de `marca`/`tinta`.
//
// Medivel (farmácia) — tons de vermelho (#DC2626 principal, escala `farma`
// no tailwind.config.js, igual à escala `red` do Tailwind).
//
// As classes abaixo são strings literais de propósito: o Tailwind só gera a
// classe quando ela aparece escrita por extenso em algum arquivo de `src`.
// Nunca monte classe de cor concatenando pedaços (ex.: `bg-${cor}-500`).

export interface TokensDaVertical {
  id: 'mercavel' | 'bombavel' | 'medivel'
  nome: string
  rota: string
  tagline: string
  descricao: string
  /** frase curta do cartão de entrada na home */
  chamada: string
  /** cor de destaque, pra referência (a mesma das classes abaixo) */
  corDestaque: string
  /** botão principal cheio */
  botao: string
  /** botão secundário / contorno */
  botaoContorno: string
  /** título da aba na home e nas páginas */
  titulo: string
  /** cartão de entrada na home */
  cartao: string
  /** selo pequeno (ex.: "combustível", "farmácia") */
  selo: string
  /** fundo claro pra seção de destaque */
  fundoClaro: string
  /** borda de destaque */
  borda: string
}

export const MERCAVEL: TokensDaVertical = {
  id: 'mercavel',
  nome: 'Mercavel',
  rota: '/supermercados',
  tagline: 'Supermercados',
  chamada: 'Compare preços de supermercados.',
  descricao: 'Compare o preço da sua compra nos mercados de Cascavel e veja onde ela sai mais barata.',
  corDestaque: '#2FBF71',
  botao: 'bg-marca-600 text-white hover:bg-marca-700',
  botaoContorno: 'border border-marca-300 bg-white text-marca-700 hover:border-marca-400',
  titulo: 'text-marca-700',
  cartao: 'border-marca-200 bg-marca-50 hover:border-marca-400',
  selo: 'bg-marca-100 text-marca-700',
  fundoClaro: 'bg-marca-50',
  borda: 'border-marca-200',
}

export const BOMBAVEL: TokensDaVertical = {
  id: 'bombavel',
  nome: 'BombaVel',
  rota: '/bomba',
  tagline: 'Combustível',
  chamada: 'Acompanhe os preços de combustíveis.',
  descricao: 'Menor preço de gasolina, etanol e diesel nos postos de Cascavel, com a data da coleta da ANP.',
  corDestaque: '#009444',
  botao: 'bg-bomba-500 text-white hover:bg-bomba-600',
  botaoContorno: 'border border-bomba-300 bg-white text-bomba-700 hover:border-bomba-400',
  titulo: 'text-bomba-700',
  cartao: 'border-bomba-200 bg-bomba-50 hover:border-bomba-400',
  selo: 'bg-bomba-100 text-bomba-700',
  fundoClaro: 'bg-bomba-50',
  borda: 'border-bomba-200',
}

export const MEDIVEL: TokensDaVertical = {
  id: 'medivel',
  nome: 'Medivel',
  rota: '/medivel',
  tagline: 'Farmácia',
  chamada: 'Compare preços de medicamentos.',
  descricao: 'Preços de remédios nas farmácias de Cascavel, raspados dos sites e enviados pela comunidade.',
  corDestaque: '#DC2626',
  botao: 'bg-farma-600 text-white hover:bg-farma-700',
  botaoContorno: 'border border-farma-300 bg-white text-farma-700 hover:border-farma-400',
  titulo: 'text-farma-700',
  cartao: 'border-farma-200 bg-farma-50 hover:border-farma-400',
  selo: 'bg-farma-100 text-farma-700',
  fundoClaro: 'bg-farma-50',
  borda: 'border-farma-200',
}

/** As três verticais, na ordem em que aparecem na home e no menu. */
export const VERTICAIS: TokensDaVertical[] = [MERCAVEL, BOMBAVEL, MEDIVEL]
