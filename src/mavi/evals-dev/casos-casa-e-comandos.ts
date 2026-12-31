import type { CasoEval } from './avaliador'
import { AMBIGUO, comando, inclui, item, NAO_ENCONTRADO, POR_KG, tipo } from './montagem'

const BEBIDAS: CasoEval[] = [
  inclui('refri 2 litros', item(['refri', 'refrigerante'], tipo('refrigerantes'), { tamanho: [2, 'l'] })),
  inclui('coca 2l', item(['coca', 'coca cola'], tipo('refrigerantes', /coca cola/), { tamanho: [2, 'l'] })),
  inclui(
    'duas cocas zero',
    item(
      ['coca zero', 'coca', 'coca cola'],
      tipo('refrigerantes', /coca cola.*(zero|sem acucar)|(zero|sem) acucar.*coca/),
      { quantidade: 2 },
    ),
  ),
  inclui('coca-cola 1,5l', item('coca cola', tipo('refrigerantes', /coca cola/), { tamanho: [1.5, 'l'] })),
  inclui('guaraná 1.5 l', item('guarana', tipo('refrigerantes', /guarana/), { tamanho: [1.5, 'l'] })),
  inclui('fardo de cerveja', item('cerveja', tipo('cervejas'), { unidade: 'fardo' })),
  inclui(
    '12 latas de skol',
    item(['skol', 'skol lata', 'lata de skol'], tipo('cervejas', /skol/), { quantidade: 12 }),
  ),
  inclui('6 brejas', item(['breja', 'cerveja'], tipo('cervejas'), { quantidade: 6 })),
  inclui(
    'cerveja sem alcool',
    item('cerveja', tipo('cervejas', /\bzero\b|sem alcool/), { restricoes: ['sem_alcool'] }),
  ),
  inclui('heineken 330ml', item('heineken', tipo('cervejas', /heineken/), { tamanho: [330, 'ml'] })),
  inclui('red bull', item('red bull', tipo('energeticos', /red bull/))),
  inclui('agua com gas', item('agua com gas', tipo('agua-com-gas'))),
  inclui('água mineral 500ml', item('agua mineral', tipo('agua-mineral'), { tamanho: [500, 'ml'] })),
  inclui('suco de uva', item('suco de uva', tipo('sucos', /uva/))),
  inclui('vinho tinto', item('vinho tinto', tipo('vinhos', /tinto/))),
]

const LIMPEZA_E_HIGIENE: CasoEval[] = [
  inclui('sabão em pó', item('sabao em po', tipo('lava-roupas'))),
  inclui(
    'omo 1,6kg',
    item('omo', tipo(['lava-roupas', 'outros-cat-limpeza'], /omo/), { tamanho: [1.6, 'kg'] }),
  ),
  inclui('detergente ypê', item('detergente', tipo('lava-loucas'), { marca: 'Ypê' })),
  inclui('3 detergentes', item('detergente', tipo('lava-loucas'), { quantidade: 3 })),
  inclui('qboa', item('qboa', tipo('agua-sanitaria', /qboa/))),
  inclui('candida', item(['candida', 'agua sanitaria'], tipo('agua-sanitaria'))),
  inclui('agua sanitaria 2l', item('agua sanitaria', tipo('agua-sanitaria'), { tamanho: [2, 'l'] })),
  inclui('bombril', item('bombril', tipo('esponjas-e-panos', /bombril/))),
  inclui(
    'palha de aço',
    item(
      ['palha de aco', 'la de aco'],
      tipo(['esponjas-e-panos', 'outros-cat-limpeza'], /la de aco|palha aco/),
    ),
  ),
  inclui(
    'bucha de lavar louça',
    item(['bucha de lavar louca', 'esponja'], tipo('esponjas-e-panos', /esponja/)),
  ),
  inclui('amaciante 2 litros', item('amaciante', tipo('amaciantes'), { tamanho: [2, 'l'] })),
  inclui('pinho sol', item('pinho sol', tipo('desinfetantes', /pinho sol/))),
  inclui(
    'papel higienico 12 rolos',
    item('papel higienico', tipo('papel-higienico'), { tamanho: [12, 'un'] }),
  ),
  inclui('papel igienico', item(['papel igienico', 'papel higienico'], tipo('papel-higienico'))),
  inclui(
    '2 rolos de papel toalha',
    item('papel toalha', tipo('papel-toalha-e-guardanapos', /toalha/), { quantidade: 2 }),
  ),
  inclui('papel alumínio', item('papel aluminio', tipo('sacos-aluminio-e-descartaveis', /papel aluminio/))),
  inclui('saco de lixo', item('saco de lixo', tipo('sacos-aluminio-e-descartaveis', /lixo/))),
  inclui('pasta de dente', item(['pasta de dente', 'creme dental'], tipo('creme-dental'))),
  inclui(
    '2 pastas de dente',
    item(['pasta de dente', 'creme dental'], tipo('creme-dental'), { quantidade: 2 }),
  ),
  inclui('xampu', item(['xampu', 'shampoo'], tipo('shampoo'))),
  inclui('shampo', item(['shampo', 'shampoo'], tipo('shampoo'))),
  inclui('sabonte', item(['sabonte', 'sabonete'], tipo('sabonetes'))),
  inclui('fio dental', item('fio dental', tipo('escova-e-fio-dental', /fio dental/))),
  inclui('modess', item(['modess', 'absorvente'], tipo('absorventes'))),
]

const PETS_E_BEBE: CasoEval[] = [
  inclui('ração', item('racao', AMBIGUO)),
  inclui(
    'ração pra cachorro 10kg',
    item(['racao cachorro', 'racao caes'], tipo('racao', /caes/), { tamanho: [10, 'kg'] }),
  ),
  inclui(
    'ração de cachorro 10100g',
    item(['racao cachorro', 'racao caes'], tipo('racao', /caes/), { tamanho: [10100, 'g'] }),
  ),
  inclui('racao de gato', item('racao de gato', tipo('racao', /gatos|whiskas|friskies/))),
  inclui('whiskas sachê', item(['whiskas', 'whiskas sache'], tipo('racao', /whiskas/))),
  inclui('areia de gato', item('areia de gato', tipo('petiscos-e-higiene-pet', /areia/))),
  inclui('fralda', item('fralda', AMBIGUO)),
  inclui(
    'fralda G',
    item(['fralda g', 'fralda'], tipo('fraldas-e-bebe', /\bg\b/), { restricoes: ['fralda_g'] }),
  ),
  inclui(
    'fralda tamanho XG',
    item(['fralda tamanho xg', 'fralda xg', 'fralda'], tipo('fraldas-e-bebe', /\bxg\b/), {
      restricoes: ['fralda_xg'],
    }),
  ),
  inclui('lenço umedecido', item('lenco umedecido', tipo('fraldas-e-bebe', /lencos? umedecidos?/))),
]

const LISTAS: CasoEval[] = [
  inclui(
    'arroz, feijão e macarrão',
    item('arroz', tipo('arroz-branco')),
    item('feijao', tipo('feijao-carioca')),
    item('macarrao', tipo('macarrao')),
  ),
  inclui(
    '2 leites e uma dúzia de ovos',
    item('leite', tipo('leite-integral'), { quantidade: 2 }),
    item('ovos', tipo('ovos'), { unidade: 'duzia' }),
  ),
  inclui('me vê 2 leites', item('leite', tipo('leite-integral'), { quantidade: 2 })),
  inclui('quero comprar três cafés por favor', item('cafe', tipo('cafe-em-po'), { quantidade: 3 })),
  inclui('põe aí um açúcar', item('acucar', tipo('acucar'))),
  inclui('anota pra mim: sal, óleo', item('sal', tipo('sal')), item('oleo', tipo('oleo-de-soja'))),
  inclui('tô precisando de detergente', item('detergente', tipo('lava-loucas'))),
  inclui(
    'bolacha água e sal, manteiga e queijo ralado',
    item(['bolacha agua e sal', 'biscoito agua e sal'], tipo('biscoito-salgado')),
    item('manteiga', tipo('manteiga')),
    item('queijo ralado', tipo('queijo-ralado')),
  ),
  inclui(
    'leite + café + pão de forma',
    item('leite', tipo('leite-integral')),
    item('cafe', tipo('cafe-em-po')),
    item('pao de forma', tipo('pao-de-forma')),
  ),
  inclui('quinze ovos', item('ovos', tipo('ovos'), { quantidade: 15 })),
  inclui('1/2 kg de carne moída', item('carne moida', POR_KG, { quantidade: 0.5, unidade: 'kg' })),
  inclui('leite x3', item('leite', tipo('leite-integral'), { quantidade: 3 })),
  inclui('parafuso sextavado', item('parafuso sextavado', NAO_ENCONTRADO)),
]

const NEGACAO: CasoEval[] = [
  inclui(
    'leite sem ser desnatado',
    item('leite', tipo(['leite-integral', 'leite-semidesnatado']), { restricoesProibidas: ['desnatado'] }),
  ),
  inclui(
    'arroz que não seja integral',
    item('arroz', tipo(['arroz-branco', 'arroz-parboilizado']), { restricoesProibidas: ['integral'] }),
  ),
  inclui(
    'arroz e feijão, não quero café',
    item('arroz', tipo('arroz-branco')),
    item('feijao', tipo('feijao-carioca')),
  ),
  comando('não quero o integral', ['remover', 'nao_entendi']),
  comando('não quero mais café', 'remover', { alvo: 'cafe' }),
  comando('não precisa de leite', 'remover', { alvo: 'leite' }),
]

const COMANDOS: CasoEval[] = [
  comando('pode tirar o café', 'remover', { alvo: 'cafe' }),
  comando('pode tirar o leite por favor', 'remover', { alvo: 'leite' }),
  comando('tira o arroz da lista', 'remover', { alvo: 'arroz' }),
  comando('quero tirar o feijão', 'remover', { alvo: 'feijao' }),
  comando('muda o leite para três', 'mudar_quantidade', { alvo: 'leite', novaQuantidade: 3 }),
  comando('troca o leite por desnatado', 'trocar', {
    alvo: 'leite',
    itens: [item('leite', tipo('leite-desnatado'), { restricoes: ['desnatado'] })],
  }),
  comando('pode trocar o arroz pelo integral', 'trocar', {
    alvo: 'arroz',
    itens: [item('arroz', tipo('arroz-integral'), { restricoes: ['integral'] })],
  }),
  comando('quanto custa o café pilão?', 'comparar_produto', {
    itens: [item('cafe', tipo('cafe-em-po'), { marca: 'Pilão' })],
  }),
  comando('qual o preço do leite', 'comparar_produto', { itens: [item('leite', tipo('leite-integral'))] }),
  comando('quanto tá o arroz 5kg', 'comparar_produto', {
    itens: [item('arroz', tipo('arroz-branco'), { tamanho: [5, 'kg'] })],
  }),
  comando('comparar minha lista', 'comparar_total'),
  comando('onde sai mais barato minha lista', 'comparar_total'),
]

const DECISOES_ABERTAS: CasoEval[] = [
  { ...inclui('frango', item('frango', null)), decisaoAberta: 'corte padrão de "frango" genérico' },
  { ...inclui('frgo', item(['frgo', 'frango'], null)), decisaoAberta: 'corte padrão de "frango" genérico' },
  comando('coisas pra um churrasco pra 10 pessoas', 'nao_entendi', { decisaoAberta: 'kit em prosa' }),
]

export const CASOS_CASA_E_COMANDOS: CasoEval[] = [
  ...BEBIDAS,
  ...LIMPEZA_E_HIGIENE,
  ...PETS_E_BEBE,
  ...LISTAS,
  ...NEGACAO,
  ...COMANDOS,
  ...DECISOES_ABERTAS,
]
