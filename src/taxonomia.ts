// classifica cada produto pelo COMEÇO do nome, que é onde o mercado diz o que o item é.
// assim "Bebida Láctea sabor Café" e "Shampoo com Cafeína" nunca viram café.
// roda na hora de usar: a coleta diária (products.json/prices.json) não muda.

export interface Tipo {
  id: string
  nome: string
  categoriaId: string
  // false nos tipos que juntam coisas diferentes (orégano e cravo são "Temperos"):
  // ali "o mais barato" não seria o mesmo item em cada mercado
  generico: boolean
}

type Regra = [nome: string, padrao: RegExp]

// a ordem importa: a primeira regra que casa ganha, então o caso específico vem antes do geral
const REGRAS: [categoria: string, regras: Regra[]][] = [
  // pratos prontos primeiro: "Arroz com Frango Congelado" não é arroz
  ['cat-congelados', [
    ['Pratos prontos', /^(arroz .*(congelad|carreteiro|com (frango|bacon|linguica|carne))|arroz perdigao|lasanha(?!.*massa)|escondidinho|fricasse|strogonoff|yakisoba|feijoada|carne moida com|mac'n|nhoque .*(molho|congelad))/],
    ['Pizzas', /^(mini )?pizza/],
    ['Hambúrgueres', /^(hamburguer|hamburger|burger)/],
    ['Empanados e petiscos', /^(bolinho .*(tilapia|peixe)|(mini )?(big )?chicken|mini perdigao chicken|empanado|nuggets|steak|tekitos|chicken|coxinha|bolinha|bolinho de (bacalhau|queijo|carne|mandioca|aipim)|petiscos? (de )?(frango|queijo)|aneis de cebola|palitinhos|croquete|quibe|kibe|dadinho)/],
    ['Batata congelada', /^batata .*(congelad|pre[ -]?frit|palito|smiles|noisette|mccain|bem brasil)/],
    ['Legumes congelados', /^(brocolis|couve.flor|mandioca|aipim|seleta|vagem|ervilha).*congelad/],
    ['Pão de queijo', /^(mini )?pao de queijo/],
    ['Pão de alho', /^(pao|paozinho) de alho/],
    ['Sanduíches e lanches', /^(sanduiche|lanche|esfiha|pastel|x[- ]|burrito)/],
    ['Sorvetes', /^(sorvete|picole|acai|gelato)/],
    ['Polpas de fruta', /^polpa /],
  ]],
  ['cat-mercearia', [
    ['Cápsulas de café', /^(capsulas?\b(?!.*(cabelo|detergente))|cafe.*(capsula|l'?or .*(espresso|capri)))/],
    ['Cappuccino e café com leite', /^(cappuccino|cafe.*(com leite|cappuccino)|supercoffee)/],
    ['Café pronto para beber', /^cafe.*(frappuccino|\d ?ml\b)/],
    ['Café solúvel', /^cafe.*(soluvel|granulado|liofilizado|nescafe (dolca|tradicao|original|matinal|gold|sache|sachet|classic))/],
    ['Café em grãos', /^cafe.*\bgraos\b(?!.*moid)/],
    ['Café em pó', /^cafe\b/],
    ['Filtros de café', /^(filtro|coador).*(cafe|papel|\b10[0-9]\b)/],
    ['Chás', /^cha\b/],
    ['Erva-mate e tereré', /^(erva[- ]mate|erva |terere)/],
    ['Achocolatado', /^(achocolatado|achoc\b|chocolate em po|cacau)/],
    ['Leite condensado', /^(leite condensado|mistura lactea condensada|composto lacteo condensado)/],
    ['Creme de leite', /^(creme de leite|mistura .*creme de leite)/],
    ['Leite de coco', /^leite de coco/],
    ['Coco ralado', /^coco /],
    ['Leite em pó', /^(leite( \w+)? po\b|leite em po|composto lacteo|formula infantil)/],
    ['Alimentação infantil', /^(papinha|farinha lactea|cereal infantil|mucilon|alimento infantil|formula)/],
    ['Arroz parboilizado', /^arroz(?!.*integral).*parboilizado/],
    ['Arroz integral', /^arroz.*integral/],
    ['Arroz especial', /^arroz.*(arboreo|carnaroli|japones|gohan|basmati|negro|vermelho|jasmim)/],
    ['Arroz branco', /^arroz\b/],
    ['Feijão carioca', /^feijao.*carioca/],
    ['Feijão preto', /^feijao.*preto/],
    ['Outros feijões', /^feijao\b/],
    ['Outros grãos', /^(lentilha|grao[- ]de[- ]bico|ervilha partida|quinoa|soja|milho (para|de) pipoca|canjica|canjiquinha|milho para canjica|trigo para quibe|semente|linhaca|chia|gergelim|sagu)/],
    ['Açúcar', /^acucar\b/],
    ['Adoçantes', /^adocante/],
    ['Sal', /^sal\b/],
    ['Azeite', /^azeite\b/],
    ['Azeitonas e conservas', /^(azeitonas?|palmito|champignon|cogumelo|pepino|picles|alcaparra|cebolinha em conserva)/],
    ['Óleo de soja', /^oleo (de )?soja/],
    ['Outros óleos e banha', /^(oleo (de )?(soja|girassol|milho|canola|algodao|coco|composto|gergelim)|oleo composto|oleo copra|banha)/],
    ['Vinagre', /^(vinagre|aceto|creme (de )?(aceto|balsamico))/],
    ['Macarrão', /^(macarrao|massa (com ovos|de semola|grano|para (lasanha|yakisoba))|espaguete|spaghetti|penne|talharim|lamen|miojo|cup noodles)/],
    ['Massas frescas', /^(massa|capeletti|ravioli|nhoque|fettuccine|rondelli|sorrentino|tortei|agnoline)(?!.*(pastel|tapioca))/],
    ['Massa de pastel e tapioca', /^(massa.*(pastel|tapioca)|tapioca|goma)/],
    ['Molho de tomate', /^(molho (de |pronto )?tomate|molho (tradicional|bolonhesa|refogado|sugo)|extrato (de )?tomate|passata|polpa de tomate|tomate (pelado|seco))/],
    ['Ketchup', /^(ketchup|catchup)/],
    ['Mostarda', /^mostarda/],
    ['Maionese', /^maionese/],
    ['Molhos prontos', /^molho\b/],
    ['Atum', /^atum/],
    ['Sardinha', /^sardinha/],
    ['Milho e ervilha em conserva', /^(milho|ervilha|seleta)/],
    ['Farinha de trigo', /^farinha de trigo/],
    ['Farofa e farinha de mandioca', /^(farofa|farinha (de )?(mand|milho|rosca|panko)|fuba|flocao|polvilho|farinha famiglia|farinha)/],
    ['Amido', /^(amido|maizena|fecula)/],
    ['Fermento e confeitaria', /^(fermento|bicarbonato|confeito|cobertura|granulado|(creme )?chantilly|essencia|aroma|corante alimenticio|po para (chantilly|glace)|mistura para (chantilly|recheio)|marshmallow|merengue)/],
    ['Mistura para bolo', /^mistura /],
    ['Temperos', /^(tempero|condimento|colorifico|colorau|oregano|pimenta|paprica|curry|louro|alecrim|manjericao|canela|cravo|endro|ervas|salsa|alho|cebola|acafrao|curcuma|noz moscada|chimichurri|camomila|coentro|cebolinha|manjerona|aji|ajinomoto|ajimomoto|glutamato|cheiro verde|cominho|anis|amaciante de carne)\b/],
    ['Caldos e sopas', /^(caldo|sopa|sopao|creme (de )?(cebola|galinha|legumes|mandioquinha|milho)\b|creme (vono|maggi|knorr)|vono)/],
    ['Aveia, granola e cereais', /^(aveia|granola|cereal(?!.*barra)|flocos|sucrilhos|muesli|musli)/],
    ['Barras de cereal e proteína', /^(barra (de )?(cereal|proteina|frutas|nuts)|barrinha|barra proteica|barra(?!.*chocolate)|cereal .*barra)/],
    ['Biscoito recheado e wafer', /^(biscoito .*(recheado|wafer)|(stick |pack biscoito )?(wafer|recheio)|pack biscoito|tubetes|bolacha recheada)/],
    ['Biscoito salgado', /^(biscoito .*(salgad|salt|cracker|agua e sal|cream)|club social|torradinha)/],
    ['Biscoitos e cookies', /^(biscoito|bolacha|cookies?|bisc\b|rosquinha|madeleine)/],
    ['Chocolates e bombons', /^(chocolate|(caixa de )?bombo[mn]|caixa de bombons|lata de coracao|bis\b|chocotrio|choc\b|barra .*chocolate|trufa|ovo de pascoa|ovinhos)/],
    ['Balas e chicletes', /^(bala|chiclete|goma de mascar|pirulito|drops|pastilha(?!.*(sanit|vaso|adesiv)))/],
    ['Doces', /^(doce|goiabada|bananada|pacoca|pacoquinha|pacokinha|pe de|cocada|ameixa|bolinho)/],
    ['Geleia, mel e creme de avelã', /^(geleia|mel\b|melado|creme (de )?(avela|amendoim|castanha|chocolate|io-io)|pasta de amendoim|nutella|xarope)/],
    ['Gelatina e sobremesas', /^(gelatina|pudim|flan|sobremesa|mousse|curau|manjar|po para (sobremesa|pudim|flan|mousse|gelatina)|po para)/],
    ['Salgadinhos e batata', /^(salgadinho|batata|chips|snack|torcida|pururuca)/],
    ['Pipoca', /^pipoca/],
    ['Amendoim e castanhas', /^(amendoim|castanha|nozes|amendoa(?! .*hidrat)|mix|uva passa|damasco)/],
    ['Suplementos', /^(whey|suplemento|creatina|albumina|alimento (a base|para))/],
  ]],
  ['cat-bebidas', [
    ['Cervejas', /^(cerveja|chopp?)/],
    ['Vinhos', /^vinho/],
    ['Espumantes', /^(espumante|champagne|champanhe|sidra|frisante)/],
    ['Destilados e drinks', /^(whisk|vodka|gin\b|cachaca|aguardente|conhaque|licor|tequila|rum\b|saque|vermou?t|steinhaeger|quentao|smirnoff|orloff|sao francisco cachaca|aperitivo|coquetel|drink|bebida keep cooler|bebida (mista|alcoolica|destilada))/],
    ['Refrigerantes', /^(refrigerante|refri\b|coca[- ]cola|guarana antarctica)/],
    ['Água com gás', /^agua (?!(sanit|micelar|tonica))(?!.*sem gas).*com gas/],
    ['Água tônica e saborizada', /^agua (tonica|saborizada|aromatizada)/],
    ['Água de coco', /^agua de coco/],
    ['Água mineral', /^agua(?! (sanit|micelar|oxigen|de colonia|raz|destil|de cheiro|de passar))/],
    ['Sucos', /^(suco(?!.*\bpo\b)|nectar|sumo|bebida (adocada|maguary))/],
    ['Refresco em pó', /^(refresco|preparado solido)/],
    ['Energéticos', /^(energetico|bebida energetica)/],
    ['Isotônicos', /^(isotonico|gatorade|powerade)/],
    ['Chás prontos', /^(cha (gelado|pronto|matte? leao \d)|kombucha|mate leao)/],
    ['Bebidas vegetais', /^(bebida (vegetal|ades|de soja|a base de|de (amendoa|aveia|coco|soja)|fresca de aveia|not)|ades\b|leite de (amendoa|aveia|soja)|alimento .*(amendoa|almond))/],
  ]],
  ['cat-laticinios', [
    ['Leite fermentado', /^leite fermentado/],
    ['Bebida láctea', /^(bebida lactea|bebida (proteica|wheyfit)|achocolatado.*pronto|shake|yopro)/],
    ['Leite sem lactose', /^leite(?! de (rosas|colonia|magnesia)).*(zero|sem|0%) lactose/],
    ['Leite semidesnatado', /^leite(?! de (rosas|colonia|magnesia)).*semi[- ]?desnatado/],
    ['Leite desnatado', /^leite(?! de (rosas|colonia|magnesia)).*desnatado/],
    ['Leite integral', /^leite(?! de (rosas|colonia|magnesia))/],
    ['Iogurtes', /^(iogurte|activia|danone|kefir|petit|coalhada|danoninho|creme quark)/],
    ['Sobremesas lácteas', /^(sobremesa lactea|chandelle|danette)/],
    ['Queijo mussarela', /^(queijo )?mussarela/],
    ['Queijo ralado', /^queijo.*ralado/],
    ['Outros queijos', /^(queijo|burrata|mussarela|polenguinho)/],
    ['Requeijão e cream cheese', /^(requeijao|cream cheese|creme (de )?(ricota|queijo|tirolez))/],
    ['Manteiga', /^manteiga(?! (de cacau|corporal))/],
    ['Margarina', /^margarina/],
    ['Nata e creme de ricota', /^(nata|ricota)/],
    ['Presunto e apresuntado', /^(presunto|apresuntado)/],
    ['Mortadela', /^mortadela/],
    ['Outros frios', /^(salame|salamitos|apresuntado|peito de (peru|frango) (defumado|fatiado|cozido)|copa|blanquet|lombo (canadense|defumado))/],
    ['Bacon', /^bacon/],
  ]],
  ['cat-carnes', [
    ['Linguiças', /^linguica/],
    ['Salsichas', /^salsicha/],
    ['Filé de frango', /^(file (de )?(frango|peito|sassami)|peito de frango)/],
    ['Coxa e sobrecoxa', /^(coxa(?!.*asa)|sobrecoxa)/],
    ['Frango e aves', /^(frango|file (de )?(frango|peito|sassami)|meio asa|moela|figado de frango|coracao de frango|filezinho|coxa|coxinha da asa|sobrecoxa|peito de frango|asa|meio da asa|chester|peru)/],
    ['Peixes e frutos do mar', /^(peixe|posta|file de (tilapia|merluza|salmao|peixe)|tilapia|salmao|camarao|bacalhau|merluza)/],
    ['Carne bovina', /^(carne(?! seca)|alcatra|picanha|contra|patinho|coxao|acem|costela bovina|maminha|fraldinha|musculo|almondega)/],
    ['Carne suína', /^(lombo|costela suina|costelinha|pernil|bisteca|panceta|suino)/],
    ['Carne seca e salgados', /^(carne seca|jerked|charque|costela (salgada|defumada)|pe suino)/],
    ['Patês', /^pate/],
  ]],
  ['cat-hortifruti', [
    ['Ovos', /^ovos?\b/],
    ['Frutas secas', /^(frutas? secas?|tamara|figo seco)/],
    ['Frutas e legumes', /^(abacaxi|abobrinha|banana|batata doce|maca|laranja|limao|uva\b|tomate|cenoura|alface|mandioquinha|beterraba|abobora)/],
    ['Flores e plantas', /^(flor|buque|orquidea|planta)/],
  ]],
  ['cat-padaria', [
    ['Panetones', /^((mini )?panettone|panetone|chocottone|chocotone)/],
    ['Pão de forma', /^pao (de forma|integral|de sanduiche|de leite)/],
    ['Torradas', /^(torrada|bruschetta)/],
    ['Pães', /^(pao|paozinho|bisnaguinha|baguete|rap10|wrap|tortilha)/],
    ['Bolos e tortas', /^(bolo|torta|cuca|waffle|sonho|rocambole)/],
  ]],
  ['cat-higiene', [
    ['Condicionador', /^(creme )?condicionador/],
    ['Shampoo', /^(shampoo|sh\b|(kit|pack)\b.*(shampoo|sh\.))/],
    ['Tratamento capilar', /^(creme (de |para |p\/ ?)?(pentear|tratamento|alisante)|creme (para |p\/|leave|skala)|banho de creme|spray reconstrutor|coat finalizador|mascara|leave-in|finalizador|serum capilar|oleo capilar|gel (fixador|capilar)|tratamento|ampola|pomada modeladora)/],
    ['Coloração', /^(tintura|(kit )?coloracao|tonalizante|descolorante|agua oxigenada)/],
    ['Creme dental', /^(creme dental|cr dental|colgate creme dental|pack (creme|gel) dental|kit (colgate )?creme dental|gel dental|pasta de dente)/],
    ['Escova e fio dental', /^(escova (dental|de dente)|escova(?!.*(cabelo|limpeza|sanit|roupa|lavar))|fio dental|fita dental)/],
    ['Enxaguante bucal', /^(enxaguante|antisseptico bucal|listerine|enxaguatorio)/],
    ['Sabonetes', /^(sabonete|sab\b|pack sabonete)/],
    ['Desodorantes', /^(desodorante|antitranspirante|des\b|.*\b(desodorante|antitranspirante)\b)/],
    ['Absorventes', /^(absorvente|protetor( intimo)? diario|coletor menstrual)/],
    ['Fraldas e bebê', /^(fralda|lencos? umedecidos?|toalhas? umedecidas?|pomada|mamadeira|chupeta|talco)/],
    ['Barbear e depilação', /^(aparelho|carga|espuma (de )?barbear|creme (de )?barbear|lamina|depilador|cera depilat|gel (de )?barbear)/],
    ['Proteção solar e repelente', /^(protetor (solar|labial)|bronzeador|repelente)/],
    ['Hidratantes e cuidados com a pele', /^(hidratante|locao|creme (hidratante|facial|corporal|nivea|preventivo|milagroso|paixao|de maos|para (as )?(maos|pes))|nivea creme|antissinais|oleo (corporal|de amendoas)|agua micelar|serum|gel de limpeza|nivea|demaquilante|esfoliante)/],
    ['Perfumaria e maquiagem', /^(perfume|colonia|deo colonia|esmalte|maquiagem|batom|removedor de esmalte|acetona|agua de colonia|leite de (rosas|colonia))/],
    ['Algodão e curativos', /^(algodao|hastes|curativo|esparadrapo|alcool gel|lenco)/],
  ]],
  ['cat-limpeza', [
    ['Lava-roupas', /^(lava[- ]roupas?\b|omo |sabao (liquido|em po)|detergente em po|sabao .*roupa)/],
    ['Sabão em barra', /^sabao/],
    ['Amaciantes', /^(amaciante|amac\b)/],
    ['Tira-manchas e alvejantes', /^(alvejante|tira[- ]manchas?\b|vanish|anil|passa facil|agua de passar)/],
    ['Lava-louças', /^(detergente(?!.*(sanitario|em po))|lava[- ]loucas?|lava louca)/],
    ['Água sanitária', /^(agua sanitaria|cloro|candida)/],
    ['Desinfetantes', /^(desinfetante|pinho|lysoform)/],
    ['Limpadores', /^(limpador|limpa|veja|cif|multiuso|desengordurante|saponaceo|sapolio|brilha|removedor|tira limo|detergente|cera|lustra|polidor|graxa)/],
    ['Banheiro e vaso', /^(pastilha|pedra sanitaria|detergente sanitario|bloco sanitario|harpic|desentupidor|soda|odorizador sanitario)/],
    ['Odorizadores', /^(aromatizador|aromatizante|odorizador|desodorizador|glade|bom ar|difusor|purificador|antimofo|neutralizador)/],
    ['Inseticidas', /^(inseticida|inset|raticida|multi ?inseticida|isca)/],
    ['Álcool', /^alcool/],
    ['Esponjas e panos', /^(esponja|la de aco|pano|flanela|la\b|vassoura|rodo|escova|luva|balde|saco (de|para) pano)/],
    ['Papel higiênico', /^papel hig/],
    ['Papel toalha e guardanapos', /^(papel toalha|toalha de papel|toalha papel|guardanapo|lenco de papel)/],
    ['Sacos, alumínio e descartáveis', /^(saco|papel (aluminio|manteiga)|filme|rolo|copo|prato|talher|palito|fosforo|acendedor)/],
    ['Pilhas e lâmpadas', /^(pilha|bateria|lampada)/],
  ]],
  ['cat-pet', [
    ['Ração', /^(racao|alimento para (caes|gatos))/],
    ['Petiscos e higiene pet', /^(petisco|bifinho|sache .*(caes|gatos)|areia|tapete|shampoo .*(caes|pet))/],
  ]],
]

// algumas palavras mudam de sentido conforme o resto do nome
const EXCECOES: [padrao: RegExp, categoria: string, tipo: string][] = [
  [/^(shampoo|sabonete|petisco|biscoito|bifinho|sache|alimento)\b.*\b(caes|cachorros?|gatos?|pet)\b/, 'cat-pet', 'Petiscos e higiene pet'],
  [/^racao\b/, 'cat-pet', 'Ração'],
  [/^cha (mate|matte).*(gelado|pronto|\d ?l\b|ml\b)/, 'cat-bebidas', 'Chás prontos'],
]

const slug = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

const VARIADOS = new Set([
  'Temperos', 'Frango e aves', 'Carne bovina', 'Carne suína', 'Peixes e frutos do mar',
  'Carne seca e salgados', 'Frutas e legumes', 'Frutas secas', 'Flores e plantas', 'Limpadores',
  'Molhos prontos', 'Outros grãos', 'Outros feijões', 'Arroz especial', 'Outros óleos e banha', 'Outros queijos',
  'Outros frios', 'Doces', 'Chocolates e bombons', 'Salgadinhos e batata', 'Empanados e petiscos',
  'Pratos prontos', 'Sanduíches e lanches', 'Suplementos', 'Azeitonas e conservas', 'Balas e chicletes',
  'Fraldas e bebê', 'Barbear e depilação', 'Perfumaria e maquiagem', 'Tratamento capilar', 'Coloração',
  'Algodão e curativos', 'Esponjas e panos', 'Sacos, alumínio e descartáveis', 'Pilhas e lâmpadas',
  'Alimentação infantil', 'Destilados e drinks', 'Petiscos e higiene pet', 'Ração', 'Banheiro e vaso',
])

const fazerTipo = (categoriaId: string, nome: string): Tipo => ({
  id: slug(nome),
  nome,
  categoriaId,
  generico: !VARIADOS.has(nome),
})

export const TIPOS: Tipo[] = REGRAS.flatMap(([categoria, regras]) =>
  regras.map(([nome]) => fazerTipo(categoria, nome)),
)
const porId = new Map(TIPOS.map((t) => [t.id, t]))

export const acharTipo = (id: string) => porId.get(id)

export function classificar(produto: { name: string; categoryId: string }): Tipo {
  const nome = produto.name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
  const excecao = EXCECOES.find(([padrao]) => padrao.test(nome))
  if (excecao) return porId.get(slug(excecao[2]))!
  // "NIVEA Sabonete...", "Dove Condicionador...": quando o nome começa pela marca, o tipo vem depois
  const semMarca = nome.replace(/^(nivea( men)?|dove|omo|veja|cif) (?=sabonete|shampoo|condicionador|creme|desodorante|locao|lava|sabao|limpador|desengordurante)/, '')
  if (semMarca !== nome) return classificar({ name: semMarca, categoryId: produto.categoryId })
  for (const [, regras] of REGRAS) {
    for (const [tipo, padrao] of regras) {
      if (padrao.test(nome)) return porId.get(slug(tipo))!
    }
  }
  return { id: `outros-${produto.categoryId}`, nome: 'Outros', categoriaId: produto.categoryId, generico: false }
}
