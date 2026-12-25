// Carne de balcao: sem codigo de barras, entao a comparacao e' por corte e por quilo.
// Cada mercado vende pecas diferentes; o site mostra o nome que o mercado usa.
import { categoriaDe } from './categorias.mjs'
import { MERCADOS, ORDEM_DOS_MERCADOS } from './mercados.mjs'

const semAcento = (texto) => String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// industrializado, temperado ou outro bicho: nao entra na comparacao de carne fresca
const FORA =
  /linguic|\bling\b|salsich|salame|morcela|mortadela|presunto|tender|chester|\bperu\b|\bave\b|fiesta|bacon|toucinho|defumad|salgad|\btemp\b|temper|recheado|empanad|nugget|almondega|hamburg|espet|cozid|desfiad|padaria|canadense|\bkit\b|ingredientes|recorte|cordao|bacalhau|salmao|tilapia|peixe|tambaqui|\bovin|cordeiro|carneiro|marreco|\bpato\b|soja|\bracao\b|\bpet\b/

// [corte, o que procurar no nome]; quando dois aparecem, vale o que vem primeiro no nome
const CORTES = {
  bovino: [
    ['Picanha', /picanha/],
    ['Filé mignon', /mignon/],
    ['Alcatra', /alcatra/],
    ['Maminha', /maminha/],
    ['Fraldinha', /frald/],
    ['Contrafilé', /contra ?-?file/],
    ['Coxão mole', /coxao mole/],
    ['Coxão duro', /coxao duro/],
    ['Patinho', /patinho/],
    ['Lagarto', /lagarto/],
    ['Acém', /\bacem\b/],
    ['Paleta', /\bpaleta/],
    ['Músculo', /musculo/],
    ['Costela', /costel/],
    ['Cupim', /cupim/],
    ['Peito e ponta de peito', /\bpeito\b/],
    ['Bisteca', /bisteca/],
    ['Bife ancho', /\bancho\b/],
    ['Bife de chorizo', /chorizo/],
    ['Fígado', /figado/],
  ],
  suino: [
    ['Lombo', /(?<!copa )\blombo/],
    ['Costela', /costel/],
    ['Pernil', /pernil/],
    ['Paleta', /\bpaleta/],
    ['Bisteca', /bisteca/],
    ['Panceta (barriga)', /panceta|barriga/],
    ['Filé mignon', /mignon/],
  ],
  frango: [
    ['Coxa e sobrecoxa', /coxa.*sobre ?coxa|coxa s\/coxa/],
    ['Sobrecoxa', /sobre ?coxa/],
    ['Coxinha da asa', /coxinha|drumet/],
    ['Meio da asa', /meio (da )?asa/],
    ['Asa', /\basa\b/],
    ['Coxa', /\bcoxa\b/],
    ['Passarinho', /passarinho/],
    ['Peito', /\bpeito\b|sassami|filezinho/],
    ['Inteiro', /\binteiro\b/],
    ['Coração', /coracao/],
    ['Moela', /moela/],
  ],
}

const ANIMAIS = { bovino: 'Boi', suino: 'Porco', frango: 'Frango' }

/** { animal, corte } pelo nome do mercado, ou null se nao for carne fresca de um corte conhecido. */
export function corteDe(nomeDoMercado) {
  const nome = semAcento(nomeDoMercado)
  if (FORA.test(nome)) return null
  const animal = /\bsuin|porco/.test(nome)
    ? 'suino'
    : /frango|\bfgo\b|sobrecoxa|\bcoxa\b|\basa\b|sassami|drumet/.test(nome)
      ? 'frango'
      : !/\bbov/.test(nome) && /pernil|\blombo|panceta|sobrepaleta|costelinha/.test(nome)
        ? 'suino'
        : 'bovino'

  let achado = null
  let onde = Infinity
  for (const [corte, procura] of CORTES[animal]) {
    const posicao = nome.search(procura)
    if (posicao >= 0 && posicao < onde) [achado, onde] = [corte, posicao]
  }
  // "moida" so vale quando o nome nao diz de que corte e'
  if (!achado && animal === 'bovino' && /\bmoida\b/.test(nome)) achado = 'Carne moída'
  if (!achado) return null
  // peito de frango: com osso e sem osso tem preco bem diferente
  if (animal === 'frango' && achado === 'Peito') achado = /(c\/|com) ?osso/.test(nome) ? 'Peito com osso' : 'Filé de peito'
  return { animal: ANIMAIS[animal], corte: achado }
}

// nas lojas Mercafacil a medida as vezes vem vazia: ai vale o "Kg" solto no nome (nao o "1kg" da embalagem)
const vendidoPorKg = (item) =>
  item.medida === 'kg' || (!item.medida && /\bkg\b/i.test(item.nome) && !/\d\s*k?g\b/i.test(item.nome))

/** Preco por quilo. Na loja com simulacao de carrinho (VTEX) o preco vem da peca: divide pelo peso dela. */
export function precoPorKg(item, mercado) {
  const peso = MERCADOS[mercado]?.simulacao && item.multiplicador > 0 ? item.multiplicador : 1
  return Math.round((item.preco / peso) * 100) / 100
}

/**
 * itensPorMercado: { mercado: itens do catalogo }. Devolve os cortes, cada um com a oferta
 * mais barata por quilo de cada mercado, da mais barata pra mais cara.
 */
export function montarCortes(itensPorMercado) {
  const cortes = new Map()
  for (const mercado of ORDEM_DOS_MERCADOS) {
    for (const item of itensPorMercado[mercado] ?? []) {
      if (!item.disponivel || !(item.preco > 0) || !vendidoPorKg(item)) continue
      // Puppo usa o departamento ("Bovinos") no lugar de "Acougue": o nome comeca com "Carne"
      if (categoriaDe(item.caminho) !== 'cat-carnes' && !/^carne /i.test(item.nome)) continue
      const corte = corteDe(item.nome)
      const precoKg = precoPorKg(item, mercado)
      if (!corte || !(precoKg >= 3 && precoKg <= 500)) continue

      const id = `${corte.animal} ${corte.corte}`
      if (!cortes.has(id)) cortes.set(id, { ...corte, ofertas: new Map() })
      const { ofertas } = cortes.get(id)
      if (ofertas.get(mercado)?.precoKg <= precoKg) continue
      const clubeKg = item.precoClube > 0 ? precoPorKg({ ...item, preco: item.precoClube }, mercado) : null
      ofertas.set(mercado, {
        mercado,
        nome: item.nome,
        precoKg,
        ...(clubeKg && clubeKg < precoKg && { clubeKg }),
        ...(/^https:\/\//.test(item.link ?? '') && { link: item.link }),
        // loja lida aos poucos (Muffatão): cada preço tem a sua data
        ...(item.lidoEm && { coletadoEm: item.lidoEm }),
      })
    }
  }

  const animais = Object.values(ANIMAIS)
  const ordem = Object.entries(CORTES).flatMap(([animal, lista]) => lista.map(([corte]) => `${ANIMAIS[animal]} ${corte}`))
  return [...cortes.entries()]
    .sort(([a, x], [b, y]) => animais.indexOf(x.animal) - animais.indexOf(y.animal) || ordem.indexOf(a) - ordem.indexOf(b))
    .map(([, c]) => ({ ...c, ofertas: [...c.ofertas.values()].sort((a, b) => a.precoKg - b.precoKg) }))
}
