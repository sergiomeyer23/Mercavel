// Categorias dos produtos das farmácias (Medivel).
//
// Os sites das farmácias não mandam uma categoria comparável (cada loja tem a sua árvore, e a coleta não
// guarda), então o produto é classificado aqui, pelo nome e pela marca, com regras escritas por extenso.
// É uma classificação automática: erra em alguns casos e cai em "Outros" quando nenhuma regra reconhece.
// A ordem das regras importa: vale a primeira que bater.

export interface CategoriaFarmacia {
  id: string
  nome: string
  descricao: string
}

export const CATEGORIAS_FARMACIA: CategoriaFarmacia[] = [
  { id: 'medicamentos', nome: 'Medicamentos', descricao: 'Comprimidos, cápsulas, gotas, xaropes, pomadas e injetáveis.' },
  { id: 'vitaminas', nome: 'Vitaminas e suplementos', descricao: 'Vitaminas, colágeno, ômega 3, proteínas e probióticos.' },
  { id: 'pele', nome: 'Cuidados com a pele', descricao: 'Hidratantes, protetor solar, séruns e limpeza facial.' },
  { id: 'cabelos', nome: 'Cabelos', descricao: 'Shampoo, condicionador, máscaras, tinturas e acessórios.' },
  { id: 'perfumes', nome: 'Perfumes', descricao: 'Perfumes, colônias e águas perfumadas.' },
  { id: 'maquiagem', nome: 'Maquiagem e unhas', descricao: 'Batom, base, máscara de cílios, esmaltes e pincéis.' },
  { id: 'higiene', nome: 'Higiene pessoal', descricao: 'Sabonete, desodorante, higiene bucal, absorventes e barbear.' },
  { id: 'bebe', nome: 'Bebê e infantil', descricao: 'Fraldas, lenços umedecidos, chupetas e mamadeiras.' },
  { id: 'ortopedia', nome: 'Ortopedia e equipamentos', descricao: 'Meias de compressão, órteses, termômetros e medidores.' },
  { id: 'alimentos', nome: 'Alimentos e bebidas', descricao: 'Chocolates, cafés, barras e bebidas.' },
  { id: 'variedades', nome: 'Casa e variedades', descricao: 'Brinquedos, bijuterias, utilidades e eletroportáteis.' },
  { id: 'outros', nome: 'Outros', descricao: 'Produtos que as regras automáticas não reconheceram.' },
]

function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
}

const NOME_DOS_LABORATORIOS = [
  'ems', 'ache', 'eurofarma', 'medley', 'biolab', 'germed', 'neo quimica', 'sandoz', 'merck', 'torrent', 'servier',
  'pint pharma', 'cimed', 'prati', 'teuto', 'libbs', 'sanofi', 'bayer', 'takeda', 'novartis', 'pfizer', 'abbott',
  'glaxo', 'gsk', 'boehringer', 'hypermarcas', 'legrand', 'mantecorp', 'neolatina', 'astrazeneca', 'roche', 'lilly',
  'apsen', 'blau', 'cristalia', 'multilab', 'uniao quimica', 'brainfarma', 'farmoquimica', 'momenta', 'myralis',
  'zydus', 'mylan', 'viatris', 'ranbaxy', 'bula', 'geolab', 'medquimica', 'sigma pharma', 'ems sigma',
]

// cada regra: [categoria, expressão sobre o NOME (sem acento, minúsculo)] e, onde ajuda, a MARCA
const REGRAS: [string, RegExp][] = [
  ['variedades', /\b(boneca|pelucia|brinquedo|massa eva|lanterna|mixer|liquidificador|ventilador|secador de|chapinha|alisador|aquecedor|brinco|colar de|colar feminino|pulseira|bijuteria|lupa|garrafa|copo|bolsa feminina|mochila|pilha|lampada|carregador|fone de ouvido|calculadora|caneta (bic|esferografica|gel|marca texto|hidrografica)|canetinha|caderno|cartela de adesivos|pano de prato|vela aromatica|sandalia|sacola|baloes|balao de|festa|pote|papagaio|estojo|papel (toalha|de presente|sulfite|craft|crepom)|alicate|cuticula|aromatizante|scrub|jaleco|chinelo|roupa|calca jeans|calca legging|calcinha|cueca|sutia|lingerie|modelador|uniforme|caneca|livro|adesivo|panela|pa de lixo|pano|home spray|aromatizador|balde|vassoura|guarda.?chuva|toalha de banho|cobertor)s?\b/],
  ['bebe', /\b(fralda|chupeta|mamadeira|bico para mamadeira|lenco umedecido|toalha(s)? umedecida(s)?|pomada (para )?assadura|assadura|infantil|kids|baby|bebe|sustagen|nan |aptamil|formula infantil|prenan|mucilon|nestogeno|nestle (nan|ninho)|ninho|cotonete infantil|babador|prendedor de chupeta|mordedor|dentinho|talco infantil)s?\b/],
  ['cabelos', /\b(shampoo|xampu|condicionador|leave.?in|finalizador|mascara (capilar|de (reconstrucao|hidratacao|tratamento|nutricao))|mascara .*(cabelo|capilar)|oleo capilar|creme (para|de) (pentear|cabelo)|tintura|coloracao|tonalizante|descolorante|po descolorante|progressiva|escova de cabelo|escova (rotativa|raquete|modeladora)|pente|grampo|presilha|elastico de cabelo|touca|fixador capilar|gel capilar|pomada capilar|colonia capilar|ampola capilar|reparador de pontas|queda de cabelo|anticaspa|cabelos?|capilar|hidratacao capilar|cronograma capilar)s?\b/],
  ['ortopedia', /\b(meia|estetoscopio|glicose|hemoglobina|tiras? de teste|fita (de )?(teste|glicemia|medidora|micropore|cirurgica)|otoscopio|esfigmomanometro|microporosa|curat|imobilizador|faixa|travesseiro|reanimador|cpap|mascara termica|luva|concha de amamentacao|tipoia|ortese|tala |cadeira de rodas|muleta|andador|bengala|joelheira|tornozeleira|munhequeira|cinta |colete |faixa elastica|bandagem|curativo|atadura|esparadrapo|gaze|seringa|agulha|termometro|medidor de|monitor de pressao|aparelho de pressao|tensiometro|glicosimetro|lancetas?|fita (de )?teste|nebulizador|inalador|oximetro|bolsa para (uro|colo|ileo)stomia|bolsa de (colostomia|urostomia)|sonda|luva (de procedimento|cirurgica|descartavel)|mascara (cirurgica|descartavel|n95|pff2|de protecao)|colar cervical|bolsa de urina|bolsa coletora|bisturi|colchao|almofada|compressa|colchao|almofada (ortopedica|anatomica)|bota ortopedica|palmilha|protese|aparelho auditivo|andadores?|bolsa termica)/],
  ['maquiagem', /\b(batom|gloss|base liquida|base para (o )?rosto|corretivo|po compacto|po facial|po solto|blush|iluminador|sombra|delineador|lapis (de olho|para olhos|para sobrancelha|labial)|rimel|mascara de cilios|cilios|sobrancelha|esmalte|nail|unhas?|lapiseira labial|labial (liquido|matte|em bastao)|tint labial|removedor de esmalte|acetona|primer|paleta de|contorno|fixador de maquiagem|pincel|esponja de maquiagem|base mate|lip tint|brilho labial|unhas? (postica|em gel)|alicate de unha|lixa de unha|cortador de unha)s?\b/],
  ['perfumes', /\b(perfume|eau de (parfum|toilette|cologne|parfum)|extrait de parfum|parfum|colonia|body splash|agua perfumada|deo colonia|deo parfum|fragrancia|splash|perfumado|victoria|body mist|secret)s?\b/],
  ['pele', /\b(protetor solar|filtro solar|bronzeador|pos.?sol|fps ?\d+|hidratante|serum|sabonete facial|limpeza facial|espuma de limpeza|agua micelar|tonico facial|esfoliante|gel de limpeza|creme facial|creme (anti|para o rosto|para rosto)|antissinais|anti.?idade|anti.?acne|acne|olheiras|contorno dos olhos|maos e unhas|creme para as maos|creme para os pes|locao|oleo corporal|oleo de (amendoas|argan|rosa mosqueta|coco)|manteiga corporal|vitamina c .*(facial|serum)|dermocosmetico|ceramida|niacinamida|acido hialuronico|retinol|body lotion|lotion|oleo demaquilante|demaquilante|facial|dermatologico|mascara|pele |skincare|skin care|mascara facial|patches?|lip balm|hidratante labial|protetor labial|cacau labial|repelente|depilatorio|cera depilatoria|creme depilatorio|depilacao)s?\b/],
  ['alimentos', /\b(chocolate|bombom|cappuccino|cafe|capsula de cafe|biscoito|bolacha|barra de cereal|barra .*(cereal|proteina)|granola|bala |balas |pirulito|chiclete|goma de mascar|drops|pastilha de menta|refrigerante|suco|agua (de coco|mineral|com gas)|cha (verde|mate|preto|de)|energetico|isotonico|achocolatado|leite|iogurte|queijo|geleia|sucralose|adocante|torrada|salgadinho|amendoim|castanha|snack|wafer|cookie|pao |macarrao|azeite|molho|tempero|sal |sopa|sorvete|picole|merengue|rosquinha|pipoca|chocottone|guarana|nutritional|freshwhey|batata|enteral|espessante|resource|isosource|cha)s?\b/],
  ['higiene', /\b(sabonete|sabao|desodorante|antitranspirante|creme dental|pasta de dente|dentifricio|escova (dental|de dente)|fio dental|fita dental|enxaguante|antisseptico bucal|listerine|colgate|oral.?b|sensodyne|absorvente|protetor diario|coletor menstrual|tampao|papel higienico|lenco de papel|lenco umedecido|cotonete|haste flexivel|algodao|aparelho de barbear|lamina de barbear|barbeador|espuma de barbear|creme de barbear|pos.?barba|lixa de pe|lamina|prestobarba|gillette|barbear|preservativo|camisinha|lubrificante|gel intimo|sabonete intimo|fralda geriatrica|fralda adulto|absorvente geriatrico|higienizador|alcool (em )?gel|alcool 70|alcool etilico|agua oxigenada|hastes?|escova|esponja de banho|bucha|touca de banho|talco|banho|chuveiro|prendedor|pinca|cortador|tesoura|limpador de lingua|irrigador)s?\b/],
]

const VITAMINAS = /\b(vitamina|florais|melatonin|suplemento|colageno|omega ?3?|probiotico|whey|creatina|bcaa|proteina|albumina|termogenico|multivitaminico|polivitaminico|magnesio|zinco|calcio|ferro quelato|coenzima|melatonina|cartilagem|glucosamina|condroitina|spirulina|cranberry|biotina|lecitina|psyllium|fibras?|oleo de (cartamo|prímula|linhaça)|gummy|goma de vitamina|chas?\b.*(emagrec|diuretic)|cha .*(emagrec|diuretic|funcional)|vitaminico|hipercalorico|maltodextrina|dextrose|glutamina|pre.?treino|barra de proteina)s?\b/

// colágeno, vitamina C e zinco também aparecem em cosméticos: aí a regra de vitaminas não vale
const COSMETICO_COM_ATIVO = /\b(shampoo|xampu|condicionador|mascara|creme|hidratante|serum|sabonete|locao|desodorante|leave.?in|finalizador|protetor|tonico|esmalte|batom|facial|capilar)s?\b/

const LISTA_DE_LABORATORIOS = new RegExp(`\\b(${NOME_DOS_LABORATORIOS.join('|')})\\b`)
const FORMA_FARMACEUTICA =
  /\b(comprimidos?|cpr|cprs|capsulas?|caps|cps|cp\b|dragea|gotas|xarope|solucao (oral|nasal|oftalmica|injetavel)|sol (oral|nasal)|suspensao|pomada|supositorio|injetavel|ampolas?|colirio|spray nasal|aerosol|inalatoria|pastilhas?|comprimido revestido|efervescente|eferv|sache|po para (solucao|suspensao)|creme vaginal|gel oftalmico|adesivo transdermico|emulsao|elixir|tabs|tablete|\d+ doses|otologica|oftalmica)s?\b/
const REMEDIO_PELO_NOME = /\b(xarope|comprimidos?|drageas?|pastilhas? para garganta|supositorios?|colirio|injetavel)\b/
const DOSE = /\b\d+([.,]\d+)?\s?(mg|mcg|ug|ui|meq|mg\/ml|mcg\/ml|g\/ml|mg\/g|%)\b/

/** Categoria do produto, pelo nome e pela marca. Sempre devolve um id de CATEGORIAS_FARMACIA. */
export function categoriaDoProduto(nome: string, marca = ''): string {
  const n = normalizar(nome)
  const m = normalizar(marca)
  const dose = DOSE.test(n)
  const forma = FORMA_FARMACEUTICA.test(n)
  const lab = LISTA_DE_LABORATORIOS.test(m) || LISTA_DE_LABORATORIOS.test(n)
  // dose + forma farmacêutica ("500mg 20 comprimidos", "solução injetável") é remédio, mesmo com seringa ou inalador junto
  const remedio = (dose && forma) || REMEDIO_PELO_NOME.test(n) || /\b(generico|similar|insulina|vacina|diu|endoceptivo|inalacao)\b/.test(n)
  // fralda geriátrica é higiene, não bebê
  if (/\b(geriatric[ao]s?|tena|incontinencia)\b/.test(n)) return 'higiene'
  // suplemento e vitamina também têm dose e cápsula: vêm antes do remédio, as outras regras depois
  if (VITAMINAS.test(n) && !COSMETICO_COM_ATIVO.test(n)) return 'vitaminas'
  if (remedio) return 'medicamentos'
  for (const [id, regra] of REGRAS) {
    if (regra.test(n)) return id
  }
  if (remedio || forma || (dose && lab) || lab) return 'medicamentos'
  return 'outros'
}

/**
 * Categoria com que o Medivel abre. Vale a da URL (?categoria=, ou todas se ela não existe); sem categoria na URL, a página
 * abre em Medicamentos, porque a lista inteira em ordem alfabética começa por perfumes de nome numérico ("1 Million...").
 * Com um texto de busca (?q= ou digitado) não há categoria padrão: a busca vale em todas, como sempre valeu.
 */
export function categoriaInicial(params: URLSearchParams, busca: string): string {
  if (params.has('categoria')) {
    const id = params.get('categoria')
    return CATEGORIAS_FARMACIA.some((c) => c.id === id) ? (id as string) : ''
  }
  return busca ? '' : 'medicamentos'
}
