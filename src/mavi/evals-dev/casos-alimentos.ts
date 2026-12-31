import type { CasoEval } from './avaliador'
import { inclui, item, NAO_ENCONTRADO, POR_KG, tipo } from './montagem'

// Fresco que o catálogo não vende (banana, cebola, cenoura) espera "não
// encontrado": resolver para iogurte ou tempero seria troca silenciosa.
const CARNES: CasoEval[] = [
  inclui('meio quilo de carne moída', item('carne moida', POR_KG, { quantidade: 0.5, unidade: 'kg' })),
  inclui('um quilo e meio de picanha', item('picanha', POR_KG, { quantidade: 1.5, unidade: 'kg' })),
  inclui('2kg de coxa e sobrecoxa', item('coxa e sobrecoxa', POR_KG, { quantidade: 2, unidade: 'kg' })),
  inclui('1 kg de patinho moído', item('patinho moido', POR_KG, { quantidade: 1, unidade: 'kg' })),
  inclui('dois quilos de costela', item('costela', POR_KG, { quantidade: 2, unidade: 'kg' })),
  inclui('3 kg de alcatra', item('alcatra', POR_KG, { quantidade: 3, unidade: 'kg' })),
  inclui('1kg de contra filé', item(['contra file', 'contrafile'], POR_KG, { quantidade: 1, unidade: 'kg' })),
  inclui(
    'meio kg de coração de frango',
    item('coracao de frango', POR_KG, { quantidade: 0.5, unidade: 'kg' }),
  ),
  inclui('1,5 kg de fraldinha', item('fraldinha', POR_KG, { quantidade: 1.5, unidade: 'kg' })),
  inclui('800g de acém', item('acem', POR_KG, { quantidade: 800, unidade: 'g' })),
  inclui('1kg de peito de frango', item('peito de frango', POR_KG, { quantidade: 1, unidade: 'kg' })),
  inclui('um kilo de bisteca', item('bisteca', POR_KG, { quantidade: 1, unidade: 'kg' })),
  inclui('linguiça toscana', item('linguica toscana', tipo('linguicas', /toscana/))),
  inclui(
    'linguissa calabresa',
    item(['linguissa calabresa', 'linguica calabresa'], tipo('linguicas', /calabresa/)),
  ),
  inclui('salsixa', item(['salsixa', 'salsicha'], tipo('salsichas'))),
  inclui(
    '2 pacotes de vina',
    item(['vina', 'salsicha'], tipo('salsichas'), { quantidade: 2, unidade: 'pacote' }),
  ),
]

const HORTIFRUTI: CasoEval[] = [
  inclui('banana', item('banana', NAO_ENCONTRADO)),
  inclui('1 kg de cebola', item('cebola', NAO_ENCONTRADO, { quantidade: 1, unidade: 'kg' })),
  inclui('cenoura', item('cenoura', NAO_ENCONTRADO)),
  inclui('quinoa', item('quinoa', NAO_ENCONTRADO)),
  inclui('tomatinho', item('tomatinho', tipo('frutas-e-legumes', /tomat/))),
  inclui('uma dúzia de ovos', item('ovos', tipo('ovos'), { unidade: 'duzia' })),
  inclui('meia dúzia de ovos', item('ovos', tipo('ovos'), { quantidade: 0.5, unidade: 'duzia' })),
  inclui('duas dúzias de ovos', item('ovos', tipo('ovos'), { quantidade: 2, unidade: 'duzia' })),
  inclui('uma bandeja de ovos', item('ovos', tipo('ovos'), { unidade: 'bandeja' })),
  inclui('ovo caipira', item(['ovo caipira', 'ovo'], tipo('ovos', /caipira/), { restricoes: ['caipira'] })),
  inclui('ovo de codorna', item('ovo de codorna', tipo('ovos', /codorna/))),
]

const LATICINIOS: CasoEval[] = [
  inclui('2 caixas de leite', item('leite', tipo('leite-integral'), { quantidade: 2, unidade: 'caixa' })),
  inclui('um litro e meio de leite', item('leite', tipo('leite-integral'), { tamanho: [1.5, 'l'] })),
  inclui(
    'leite semi desnatado',
    item(['leite', 'leite semi desnatado'], tipo('leite-semidesnatado'), { restricoes: ['semidesnatado'] }),
  ),
  inclui('leite s/ lactose', item('leite', tipo('leite-sem-lactose'), { restricoes: ['sem_lactose'] })),
  inclui(
    'leite zero lactose 1l',
    item(['leite', 'leite zero lactose'], tipo('leite-sem-lactose'), {
      tamanho: [1, 'l'],
      restricoes: ['sem_lactose'],
    }),
  ),
  inclui('lete integral', item(['lete', 'leite'], tipo('leite-integral'), { restricoes: ['integral'] })),
  inclui('leite moça', item('leite moca', tipo('leite-condensado'))),
  inclui('leite condensado', item('leite condensado', tipo('leite-condensado'))),
  inclui('creme de leite', item('creme de leite', tipo('creme-de-leite'))),
  inclui('200g de presunto', item('presunto', tipo('presunto-e-apresuntado'), { tamanho: [200, 'g'] })),
  inclui('mortandela', item(['mortandela', 'mortadela'], tipo('mortadela'))),
  inclui(
    'muçarela fatiada',
    item(['mucarela fatiada', 'mussarela fatiada', 'mussarela'], tipo('queijo-mussarela')),
  ),
  inclui(
    '300g de queijo mussarela',
    item('queijo mussarela', tipo('queijo-mussarela'), { tamanho: [300, 'g'] }),
  ),
  inclui('requeijao', item('requeijao', tipo('requeijao-e-cream-cheese'))),
  inclui('iorgute natural', item(['iorgute natural', 'iogurte natural'], tipo('iogurtes', /natural/))),
  inclui('danone', item('danone', tipo('iogurtes'))),
  inclui('qualy 500g', item('qualy', tipo('margarina', /qualy/), { tamanho: [500, 'g'] })),
  inclui('mantega sem sal', item(['mantega sem sal', 'manteiga sem sal'], tipo('manteiga', /sem sal/))),
]

const MERCEARIA: CasoEval[] = [
  inclui(
    'arroz tio joão 5kg',
    item('arroz', tipo(['arroz-branco', 'arroz-parboilizado']), { marca: 'Tio João', tamanho: [5, 'kg'] }),
  ),
  inclui('5 kg de arroz', item('arroz', tipo('arroz-branco'), { tamanho: [5, 'kg'] })),
  inclui(
    'dois pct de arroz 5kg',
    item('arroz', tipo('arroz-branco'), { quantidade: 2, unidade: 'pacote', tamanho: [5, 'kg'] }),
  ),
  inclui('arros integral', item(['arros', 'arroz'], tipo('arroz-integral'), { restricoes: ['integral'] })),
  inclui(
    'arroz parbolizado 5kg',
    item(['arroz', 'arroz parbolizado'], tipo('arroz-parboilizado'), {
      tamanho: [5, 'kg'],
      restricoes: ['parboilizado'],
    }),
  ),
  inclui('feijao preto 1kg', item('feijao preto', tipo('feijao-preto'), { tamanho: [1, 'kg'] })),
  inclui('fejao carioca', item(['fejao carioca', 'feijao carioca'], tipo('feijao-carioca'))),
  inclui('café pilão', item('cafe', tipo('cafe-em-po'), { marca: 'Pilão' })),
  inclui(
    'café da marca pilão 500g',
    item('cafe', tipo('cafe-em-po'), { marca: 'Pilão', tamanho: [500, 'g'] }),
  ),
  inclui(
    'meio quilo de café',
    item('cafe', tipo('cafe-em-po'), {
      tamanho: [500, 'g'],
      outrasMedidas: [{ quantidade: 0.5, unidade: 'kg', tamanho: null }],
    }),
  ),
  inclui('cafe soluvel', item('cafe', tipo('cafe-soluvel'), { restricoes: ['soluvel'] })),
  inclui('nescau', item('nescau', tipo('achocolatado', /nescau/))),
  inclui('toddy', item('toddy', tipo('achocolatado', /toddy/))),
  inclui('maizena', item('maizena', tipo('amido', /maizena/))),
  inclui('miojo', item('miojo', tipo('macarrao'))),
  inclui('5 miojos', item('miojo', tipo('macarrao'), { quantidade: 5 })),
  inclui(
    'macarrao espaguete 500g',
    item('macarrao espaguete', tipo('macarrao', /espaguete|spaghetti/), { tamanho: [500, 'g'] }),
  ),
  inclui('açucar 5kg', item('acucar', tipo('acucar'), { tamanho: [5, 'kg'] })),
  inclui('assucar', item(['assucar', 'acucar'], tipo('acucar'))),
  inclui('2 óleos', item('oleo', tipo('oleo-de-soja'), { quantidade: 2 })),
  inclui('oleo de soja 900ml', item('oleo de soja', tipo('oleo-de-soja'), { tamanho: [900, 'ml'] })),
  inclui('1kg de sal', item('sal', tipo('sal'), { tamanho: [1, 'kg'] })),
  inclui('catchup', item(['catchup', 'ketchup'], tipo('ketchup'))),
  inclui('maionese', item('maionese', tipo('maionese'))),
  inclui('nutella', item('nutella', tipo('geleia-mel-e-creme-de-avela', /nutella/))),
  inclui(
    'molho de tomate sachê',
    item(['molho de tomate', 'molho de tomate sache'], tipo('molho-de-tomate')),
  ),
  inclui('extrato de tomate', item('extrato de tomate', tipo('molho-de-tomate', /extrato/))),
  inclui('farinha de trigo 1kg', item('farinha de trigo', tipo('farinha-de-trigo'), { tamanho: [1, 'kg'] })),
  inclui('bolacha água e sal', item(['bolacha agua e sal', 'biscoito agua e sal'], tipo('biscoito-salgado'))),
  inclui(
    'bolacha recheada',
    item(['bolacha recheada', 'biscoito recheado'], tipo('biscoito-recheado-e-wafer')),
  ),
  inclui('batata palha', item('batata palha', tipo('salgadinhos-e-batata', /palha/))),
]

const PADARIA_E_CONGELADOS: CasoEval[] = [
  inclui('pão de queijo', item('pao de queijo', tipo('pao-de-queijo'))),
  inclui(
    'pão de queijo e café',
    item('pao de queijo', tipo('pao-de-queijo')),
    item('cafe', tipo('cafe-em-po')),
  ),
  inclui('pao de alho', item('pao de alho', tipo('pao-de-alho'))),
  inclui(
    'pão de forma integral',
    item('pao de forma', tipo('pao-de-forma', /integral/), { restricoes: ['integral'] }),
  ),
  inclui(
    '6 pães franceses',
    item(['paes franceses', 'pao frances'], tipo('paes', /frances/), { quantidade: 6 }),
  ),
  inclui('piza congelada', item(['piza congelada', 'pizza congelada'], tipo('pizzas'))),
  inclui('batata frita congelada', item('batata frita congelada', tipo('batata-congelada'))),
  inclui('hamburguer', item('hamburguer', tipo('hamburgueres'))),
  inclui('nugets', item(['nugets', 'nuggets'], tipo('empanados-e-petiscos'))),
  inclui('sorvete', item('sorvete', tipo('sorvetes'))),
]

export const CASOS_ALIMENTOS: CasoEval[] = [
  ...CARNES,
  ...HORTIFRUTI,
  ...LATICINIOS,
  ...MERCEARIA,
  ...PADARIA_E_CONGELADOS,
]
