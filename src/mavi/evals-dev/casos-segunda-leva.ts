import type { CasoEval } from './avaliador'
import { AMBIGUO, comando, inclui, item, NAO_ENCONTRADO, POR_KG, tipo } from './montagem'

// Escrita e medida ANTES da implementação, com placar próprio: mostra se a
// melhora vale para frases que não guiaram as regras.
export const CASOS_SEGUNDA_LEVA: CasoEval[] = [
  inclui('2 kg de costela de porco', item('costela de porco', POR_KG, { quantidade: 2, unidade: 'kg' })),
  inclui(
    'três quilos e meio de frango inteiro',
    item('frango inteiro', POR_KG, { quantidade: 3.5, unidade: 'kg' }),
  ),
  inclui(
    'meio quilo de presunto',
    item('presunto', tipo('presunto-e-apresuntado'), { quantidade: 0.5, unidade: 'kg' }),
  ),
  inclui('10 kg de carvão', item('carvao', NAO_ENCONTRADO, { tamanho: [10, 'kg'] })),
  inclui('5kg de açúcar', item('acucar', tipo('acucar'), { tamanho: [5, 'kg'] })),
  inclui(
    '2 kg de farinha de trigo',
    item('farinha de trigo', tipo('farinha-de-trigo'), { tamanho: [2, 'kg'] }),
  ),
  inclui('meio litro de óleo', item('oleo', tipo('oleo-de-soja'), { tamanho: [500, 'ml'] })),
  inclui(
    'dois litros de coca',
    item(['coca', 'coca cola'], tipo('refrigerantes', /coca cola/), { tamanho: [2, 'l'] }),
  ),
  inclui('vinte pães', item(['paes', 'pao'], tipo(['paes', 'pao-de-forma']), { quantidade: 20 })),
  inclui('3 cx de leite', item('leite', tipo('leite-integral'), { quantidade: 3, unidade: 'caixa' })),
  inclui(
    '1 pacote de bolacha maria',
    item(['bolacha maria', 'biscoito maria'], tipo('biscoitos-e-cookies', /maria/), { unidade: 'pacote' }),
  ),
  inclui('4 latas de atum', item('atum', tipo('atum'), { quantidade: 4 })),
  inclui('2 garrafas de vinho', item('vinho', tipo('vinhos'), { quantidade: 2 })),
  inclui('uma lata de leite condensado', item('leite condensado', tipo('leite-condensado'))),
  inclui('cerveja 2 fardos', item('cerveja', tipo('cervejas'), { quantidade: 2, unidade: 'fardo' })),
  inclui(
    'fralda M 30 unidades',
    item(['fralda m', 'fralda'], tipo('fraldas-e-bebe', /\bm\b/), {
      tamanho: [30, 'un'],
      restricoes: ['fralda_m'],
    }),
  ),
  inclui('batata', item('batata', NAO_ENCONTRADO)),
  inclui('alho', item('alho', NAO_ENCONTRADO)),
  inclui('morango', item('morango', NAO_ENCONTRADO)),
  inclui('laranja', item('laranja', NAO_ENCONTRADO)),
  inclui('sprite', item('sprite', tipo('refrigerantes', /sprite/))),
  inclui('brahma', item('brahma', tipo('cervejas', /brahma/))),
  inclui('doritos', item('doritos', tipo('salgadinhos-e-batata', /doritos/))),
  inclui('sucrilhos', item('sucrilhos', tipo('aveia-granola-e-cereais'))),
  inclui('cotonete', item('cotonete', tipo('algodao-e-curativos', /hastes|cotonete/))),
  inclui('gilete', item(['gilete', 'aparelho de barbear'], tipo('barbear-e-depilacao', /aparelho/))),
  inclui('sazon', item('sazon', tipo(['temperos', 'caldos-e-sopas'], /sazon/))),
  inclui('nestle', item('nestle', NAO_ENCONTRADO)),
  inclui('achocolatado', item('achocolatado', tipo('achocolatado'))),
  inclui('suco em pó', item('suco em po', tipo('refresco-em-po'))),
  inclui('comida de cachorro', item(['comida de cachorro', 'racao de cachorro'], tipo('racao', /caes/))),
  inclui('biscoito nescau', item('biscoito nescau', tipo('biscoitos-e-cookies', /nescau/))),
  inclui('deterjente', item(['deterjente', 'detergente'], tipo('lava-loucas'))),
  inclui('magarina', item(['magarina', 'margarina'], tipo('margarina'))),
  inclui('chocolate', item('chocolate', tipo('chocolates-e-bombons'))),
  inclui('ração', item('racao', AMBIGUO)),
  inclui('leite, sem lactose', item('leite', tipo('leite-sem-lactose'), { restricoes: ['sem_lactose'] })),
  inclui(
    'arroz e leite, menos o integral',
    item('arroz', tipo('arroz-branco')),
    item('leite', tipo(['leite-semidesnatado', 'leite-desnatado', 'leite-integral']), {
      restricoesProibidas: ['integral'],
    }),
  ),
  inclui(
    'Oi Mavi, me dá 2 cafés e um pacote de arroz',
    item('cafe', tipo('cafe-em-po'), { quantidade: 2 }),
    item('arroz', tipo('arroz-branco'), { unidade: 'pacote' }),
  ),
  inclui(
    'coloca leite, pão de queijo e sabão em pó',
    item('leite', tipo('leite-integral')),
    item('pao de queijo', tipo('pao-de-queijo')),
    item('sabao em po', tipo('lava-roupas')),
  ),
  inclui('gostaria de 2 manteigas', item('manteiga', tipo('manteiga'), { quantidade: 2 })),
  inclui('tira manchas', item('tira manchas', tipo('tira-manchas-e-alvejantes'))),
  comando('esquece o café', 'remover', { alvo: 'cafe' }),
  comando('pode remover a cerveja da minha lista', 'remover', { alvo: 'cerveja' }),
  comando('muda o arroz para dois', 'mudar_quantidade', { alvo: 'arroz', novaQuantidade: 2 }),
  comando('dá pra trocar o café por solúvel?', 'trocar', {
    alvo: 'cafe',
    itens: [item('cafe', tipo('cafe-soluvel'), { restricoes: ['soluvel'] })],
  }),
  comando('quanto está a cerveja', 'comparar_produto', { itens: [item('cerveja', tipo('cervejas'))] }),
]
