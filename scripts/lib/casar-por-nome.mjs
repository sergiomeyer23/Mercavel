// Segundo passe do casamento. O mesmo produto pode ter EANs diferentes (embalagem, promocao, fabrica),
// entao quem ficou sem par ganha outra chance por marca + tamanho + nome.
//
// Regras: marca e tamanho iguais, nomes parecidos (Jaccard >= 0.75), nenhuma palavra que muda o produto
// so de um lado (zero, diet, integral...) e o par precisa ser o melhor dos dois lados. Na duvida, nao casa.
//
// O mesmo matcher serve ao 3o passe (unificacao de duplicados): roda sobre todos os produtos, um item
// por produto x mercado com estoque, com o id do produto no lugar do EAN. O portao de contradicao
// (semContradicao) vive DENTRO do mesmoProduto: um par contraditorio vale nota 0 na hora de escolher
// o melhor parceiro, o que impede o par errado de roubar o slot do certo (ex.: Tempero com pimenta
// x sem pimenta). Itens podem trazer `tamanho` (o (q, u) do registro em unidade-base): quando os
// dois lados trazem, ele tem que ser igual — o parse do nome nao enxerga "8 Unidades" nem pacote.

import { unidadesNaEmbalagem } from './qualidade.mjs'
import { semAcento } from './texto.mjs'

const palavras = (t) => semAcento(t).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean)

const SO_TAMANHO = /^\d+([.,]\d+)?(kg|g|mg|ml|l|lt|un|und|unid)?$/
const UNIDADES_SOLTAS = new Set(['kg', 'g', 'mg', 'ml', 'l', 'lt', 'un', 'und', 'unid', 'litro', 'litros', 'c'])
const VAZIAS = new Set([
  'de', 'da', 'do', 'das', 'dos', 'com', 'e', 'em', 'a', 'o', 'para', 'pacote', 'caixa', 'lata', 'garrafa',
  'pet', 'sache', 'pote', 'unidade', 'tipo', 'pct', 'cx', 'fardo', 'embalagem', 'sem',
  // enfeite que um mercado escreve e o outro omite ("Detergente Liquido Limpol" x "Detergente Limpol")
  'liquido', 'liquida', 'liq', 'tradicional', 'original', 'classico', 'classica', 'frasco',
  // sal de cozinha no Brasil e' iodado por lei; um mercado escreve e o outro omite
  'iodado', 'iodada',
])
// Se so um dos nomes tem uma dessas, nao e' o mesmo item.
const CRITICAS = new Set([
  'zero', 'diet', 'light', 'integral', 'desnatado', 'semidesnatado', 'desnatada', 'lactose', 'gluten',
  'organico', 'organica', 'gratis', 'desconto', 'fit', 'kids', 'infantil', 'refil', 'concentrado', 'descafeinado', 'cafeina',
])

export const UNID = { kg: ['massa', 1000], g: ['massa', 1], mg: ['massa', 0.001], l: ['volume', 1000], lt: ['volume', 1000], litro: ['volume', 1000], litros: ['volume', 1000], ml: ['volume', 1], un: ['unid', 1], und: ['unid', 1], unid: ['unid', 1], unidade: ['unid', 1], unidades: ['unid', 1] }

// regex gerada das chaves de UNID (maiores primeiro, para "litros" ganhar de "l"): unidade nova entra so no mapa
const UNIDADES_NO_NOME = Object.keys(UNID).sort((a, b) => b.length - a.length).join('|')
const TAMANHO_NO_NOME = new RegExp(`(\\d+(?:[.,]\\d+)?)\\s?(${UNIDADES_NO_NOME})\\b`, 'g')

/** Tamanho escrito no nome ("500g", "1,5 L", "12 un") em unidade-base, ou null se nao tiver. */
export function tamanhoExplicito(nome) {
  const achados = [...semAcento(nome).matchAll(TAMANHO_NO_NOME)]
  const m = achados[achados.length - 1]
  if (!m) return null
  const [tipo, fator] = UNID[m[2]]
  return { tipo, valor: Math.round(Number(m[1].replace(',', '.')) * fator * 1000) / 1000 }
}

// (q, u) do registro em unidade-base: 500g == 0,5kg, 1500ml == 1,5l, 8 un == 8 un.
// E' o tamanho que vale no portao do 3o passe — o parse do nome nao enxerga "8 Unidades"
// nem distingue pacote (6 un x 90 g).
export function tamanhoBase(quantidade, unidade) {
  const u = String(unidade ?? '').toUpperCase()
  if (u === 'KG') return { tipo: 'massa', valor: Math.round(quantidade * 1000 * 1000) / 1000 }
  if (u === 'G') return { tipo: 'massa', valor: Math.round(quantidade * 1000) / 1000 }
  if (u === 'MG') return { tipo: 'massa', valor: Math.round(quantidade / 1000 * 1000) / 1000 }
  if (u === 'L') return { tipo: 'volume', valor: Math.round(quantidade * 1000 * 1000) / 1000 }
  if (u === 'ML') return { tipo: 'volume', valor: Math.round(quantidade * 1000) / 1000 }
  if (u === 'UN') return { tipo: 'unid', valor: Math.round(quantidade * 1000) / 1000 }
  return null
}

// Lojas Mercafacil (Irani, Riviera) as vezes mandam o FABRICANTE no campo marca ("Km Ind Quimica" para
// "Amaciante Vida Macia", "Anhembi S/A" para "Agua Sanitaria Qboa"). Como o 2o passe exige marca igual,
// esses itens nunca casavam. Aqui a marca vira a marca que aparece no nome, quando ela e' uma das marcas
// ja conhecidas dos mercados com codigo de barras. Sem achado, mantem a marca que veio.
const compacta = (t) => palavras(t).join('')
const MARCAS_GENERICAS = new Set(['geral', 'marcaexemplo', 'festval', 'muffato', 'atacadao', 'irani', 'riviera', 'puppo', 'muffatao', 'diversos', 'importado', 'natural'])

/** Mapa marca compacta ("vidamacia") -> marca como veio, so das marcas usaveis. */
export function marcasConhecidas(marcas) {
  const mapa = new Map()
  for (const marca of marcas) {
    const chave = compacta(marca ?? '')
    if (chave.length < 3 || MARCAS_GENERICAS.has(chave) || mapa.has(chave)) continue
    mapa.set(chave, marca)
  }
  return mapa
}

/**
 * Marca do item para o casamento. Se a marca recebida ja aparece no nome, vale ela. Senao, a maior
 * marca conhecida que aparece no nome (ate 3 palavras seguidas). Sem achado, a marca recebida.
 */
export function marcaPeloNome(nome, marca, conhecidas) {
  const toks = palavras(nome)
  const dela = palavras(marca ?? '')
  const texto = ` ${toks.join(' ')} `
  if (dela.length > 0 && texto.includes(` ${dela.join(' ')} `)) return marca
  for (let tamanho = 3; tamanho >= 1; tamanho--) {
    for (let i = 0; i + tamanho <= toks.length; i++) {
      const janela = toks.slice(i, i + tamanho)
      const chave = janela.join('')
      if (tamanho === 1 && chave.length < 4) continue
      if (/^\d+$/.test(chave) || SO_TAMANHO.test(chave)) continue
      if (conhecidas.has(chave)) return conhecidas.get(chave)
    }
  }
  return marca
}

// Sinonimos de escrita entre mercados: a mesma palavra com outra roupa nao pode derrubar o casamento.
const SINONIMOS = { recheio: 'recheado' }

export function tokensDoNome(nome, marca) {
  const daMarca = new Set(palavras(marca ?? ''))
  // "Tipo 1" e "TP1" sao o mesmo atributo e ele MUDA o produto (arroz tipo 1 x tipo 2):
  // vira um token so ("tipo1"), senao "tipo" cai nas vazias e o numero cai no SO_TAMANHO
  // e os dois tipos casavam como se fossem o mesmo item.
  const normalizado = semAcento(nome)
    .replace(/\btipo\s*(\d)\b/g, 'tipo$1')
    .replace(/\btp\s*(\d)\b/g, 'tipo$1')
  return palavras(normalizado)
    .map((p) => SINONIMOS[p] ?? p)
    .filter((p) => !daMarca.has(p) && !SO_TAMANHO.test(p) && !UNIDADES_SOLTAS.has(p) && !VAZIAS.has(p))
}

/** Numero do "tipo N"/"TPN" escrito no nome, ou null. Tipo diferente = produto diferente. */
export function tipoDoNome(nome) {
  const m = semAcento(nome).match(/\b(?:tipo|tp)\s*(\d)\b/)
  return m ? Number(m[1]) : null
}

export function similaridade(a, b) {
  const A = new Set(a)
  const B = new Set(b)
  const comum = [...A].filter((t) => B.has(t)).length
  const total = new Set([...A, ...B]).size
  if (total === 0) return { jaccard: 0, comum }
  return { jaccard: comum / total, comum }
}

const IMPLICITO_POSITIVO = ['sal', 'acucar', 'lactose', 'gluten', 'cafeina', 'alcool']
const EXPLICITO = ['gas', 'pimenta']

// Polaridade de um atributo no nome cru: 'pos' (com), 'neg' (sem) ou null (nao menciona).
// Reconhece 'sem X', 's/X', 'zero X' como "sem"; 'com X', 'c/X' e o proprio X como "com".
function polaridade(nome, palavra) {
  const toks = palavras(nome)
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]
    if ((t === 'sem' || t === 'zero' || t === 's') && toks[i + 1] === palavra) return 'neg'
  }
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i]
    if (t === palavra) return 'pos'
    if ((t === 'com' || t === 'c') && toks[i + 1] === palavra) return 'pos'
  }
  // 'C/Sal' e 'C/S' sao forma abreviada de 'com sal'
  if (palavra === 'sal') {
    const i = toks.indexOf('c')
    if (i >= 0 && (toks[i + 1] === 's' || toks[i + 1] === 'sal')) return 'pos'
  }
  return null
}

const EMBALAGENS = [
  ['lata'], ['sache'], ['garrafa', 'pet', 'vidro'], ['pote'], ['frasco'],
  ['bisnaga'], ['tubo'], ['caixa', 'pacote'], ['refil'], ['spray', 'aerossol'], ['roll-on'],
]

function embalagem(nome) {
  const toks = new Set(palavras(nome))
  for (let i = 0; i < EMBALAGENS.length; i++) {
    if (EMBALAGENS[i].some((w) => toks.has(w))) return i
  }
  return null
}

const SABORES = new Set(['morango', 'chocolate', 'baunilha', 'limao', 'laranja', 'uva', 'maracuja',
  'abacaxi', 'cereja', 'pessego', 'manga', 'coco', 'menta', 'hortela', 'framboesa', 'amora',
  'kiwi', 'melancia', 'tangerina', 'acai', 'guarana', 'cola', 'tonica', 'cappuccino',
  'caramelo', 'avela', 'pistache'])

// Sabores declarados no nome. Subconjunto nao e' contradicao (o nome curto pode so omitir
// o sabor), mas pede revisao manual — ver saborEmSubconjunto.
export function saboresDoNome(nome) {
  return new Set(palavras(nome).filter((t) => SABORES.has(t)))
}

// Um lado declara um sabor a mais que o outro (ex.: Coco x Coco e Abacaxi): nao rejeita,
// mas vai para a lista de revisao do --simular.
export function saborEmSubconjunto(a, b) {
  const ta = saboresDoNome(a)
  const tb = saboresDoNome(b)
  if (ta.size === 0 || tb.size === 0 || ta.size === tb.size) return false
  const [menor, maior] = ta.size < tb.size ? [ta, tb] : [tb, ta]
  return [...menor].every((t) => maior.has(t))
}

// Contradicao entre dois nomes. Devolve o motivo ou null. Quatro regras, em ordem:
// polaridade com/sem, embalagem, quantidade de unidades na embalagem e sabor.
// A regra do sabor e' disjuntiva: so rejeita quando os dois lados declaram sabores e
// nenhum e' compartilhado. Validado sobre os 621 casamentos ao vivo: rejeita exatamente
// 4 (Margarina sem/com sal, Milho lata x sache, Garibaldi sem/com alcool, Bold sem/com
// acucar) e nada mais.
// Tamanho em letra (fralda, luva, roupa): P/M/G/GG. O "g" de grama some nas unidades
// soltas e a fralda G casava com a M — aqui a letra vale quando nao vem depois de numero.
const TAMANHOS_LETRA = new Set(['pp', 'p', 'm', 'g', 'gg', 'xg', 'xxg'])
export function tamanhoLetra(nome) {
  const toks = palavras(nome)
  for (let i = 0; i < toks.length; i++) {
    if (TAMANHOS_LETRA.has(toks[i]) && !/^\d+$/.test(toks[i - 1] ?? '')) return toks[i]
  }
  return null
}

export function semContradicao(a, b) {
  const la = tamanhoLetra(a)
  const lb = tamanhoLetra(b)
  if (la !== null && lb !== null && la !== lb) return `tamanho ${la} x ${lb}`
  const ta2 = tipoDoNome(a)
  const tb2 = tipoDoNome(b)
  if (ta2 !== null && tb2 !== null && ta2 !== tb2) return `tipo ${ta2} x tipo ${tb2}`
  for (const palavra of IMPLICITO_POSITIVO) {
    const pa = polaridade(a, palavra) ?? 'pos'
    const pb = polaridade(b, palavra) ?? 'pos'
    if (pa !== pb) return `polaridade ${palavra}: ${pa} x ${pb}`
  }
  for (const palavra of EXPLICITO) {
    const pa = polaridade(a, palavra)
    const pb = polaridade(b, palavra)
    if (pa !== null && pb !== null && pa !== pb) return `polaridade ${palavra}: ${pa} x ${pb}`
  }
  const ea = embalagem(a)
  const eb = embalagem(b)
  if (ea !== null && eb !== null && ea !== eb) return `embalagem ${EMBALAGENS[ea][0]} x ${EMBALAGENS[eb][0]}`
  const ua = unidadesNaEmbalagem(a)
  const ub = unidadesNaEmbalagem(b)
  if (ua !== ub) return `pacote ${ua} x ${ub} unidades`
  const ta = saboresDoNome(a)
  const tb = saboresDoNome(b)
  if (ta.size > 0 && tb.size > 0 && ![...ta].some((t) => tb.has(t))) {
    return `sabor disjunto ${[...ta]} x ${[...tb]}`
  }
  return null
}

function mesmoProduto(a, b) {
  // o portao vive aqui dentro: par contraditorio vale nota 0 na hora de escolher
  // o melhor parceiro, e nao so some depois dos grupos formados
  if (semContradicao(a.nome, b.nome)) return 0
  // porteira de tamanho do registro (quando os dois lados trazem): o parse do nome
  // nao enxerga "8 Unidades" nem pacote (6 un x 90 g)
  if (a.tamanho && b.tamanho && (a.tamanho.tipo !== b.tamanho.tipo || a.tamanho.valor !== b.tamanho.valor)) return 0
  for (const critica of CRITICAS) if (a.tokens.includes(critica) !== b.tokens.includes(critica)) return 0
  const { jaccard, comum } = similaridade(a.tokens, b.tokens)
  if (jaccard < 0.75) return 0
  // com tao poucas palavras em comum, so vale se os nomes forem identicos
  if (comum < 2 && jaccard < 1) return 0
  return jaccard
}

// so se compara quem tem a mesma marca e o mesmo tamanho
function marcaETamanho(item) {
  const marca = semAcento(item.marca ?? '').replace(/[^a-z0-9]/g, '')
  const tam = item.tamanho ?? tamanhoExplicito(item.nome)
  return marca && tam ? `${marca}|${tam.tipo}|${tam.valor}` : null
}

/** EANs dos itens que passam no matcher com algum item da `base`, mesmo sem ser o melhor par. */
export function comCandidato(itens, base) {
  const comTokens = (i) => ({ ...i, tokens: tokensDoNome(i.nome, i.marca) })
  const porChave = new Map()
  for (const item of base) {
    const chave = marcaETamanho(item)
    if (chave) porChave.set(chave, [...(porChave.get(chave) ?? []), comTokens(item)])
  }
  return new Set(
    itens
      .filter((item) => (porChave.get(marcaETamanho(item)) ?? []).some((b) => mesmoProduto(comTokens(item), b) > 0))
      .map((item) => item.ean),
  )
}

// itens: [{ mercado, ean, nome, marca }] sem par no primeiro passe — ou, no 3o passe,
// [{ mercado, id, nome, marca, tamanho }] um por produto x mercado com estoque.
// `tamanho` e' o (q, u) do registro em unidade-base; quando vem, agrupa por ele.
// Devolve grupos de itens (um por mercado, 2 ou mais) que sao o mesmo produto.
export function casarOrfaos(itens) {
  const grupos = new Map()
  for (const item of itens) {
    const chave = marcaETamanho(item)
    if (!chave) continue
    if (!grupos.has(chave)) grupos.set(chave, [])
    grupos.get(chave).push({ ...item, tokens: tokensDoNome(item.nome, item.marca) })
  }

  const saida = []
  for (const lista of grupos.values()) {
    const mercados = [...new Set(lista.map((i) => i.mercado))]
    if (mercados.length < 2) continue

    // melhor parceiro de cada item, mercado por mercado
    const melhor = new Map() // item -> Map(mercado -> { alvo, nota, empate })
    for (const a of lista) {
      const porMercado = new Map()
      for (const b of lista) {
        if (a.mercado === b.mercado) continue
        const nota = mesmoProduto(a, b)
        if (nota === 0) continue
        const atual = porMercado.get(b.mercado)
        if (!atual || nota > atual.nota) porMercado.set(b.mercado, { alvo: b, nota, empate: false })
        else if (nota === atual.nota) atual.empate = true
      }
      melhor.set(a, porMercado)
    }

    // so vale se os dois lados se escolhem e nao ha empate
    const visto = new Set()
    for (const a of lista) {
      if (visto.has(a)) continue
      const grupo = [a]
      for (const { alvo, empate } of melhor.get(a).values()) {
        if (empate || visto.has(alvo)) continue
        const volta = melhor.get(alvo)?.get(a.mercado)
        if (volta && !volta.empate && volta.alvo === a) grupo.push(alvo)
      }
      if (grupo.length >= 2 && new Set(grupo.map((i) => i.mercado)).size === grupo.length) {
        grupo.forEach((i) => visto.add(i))
        saida.push(
          grupo.map(({ mercado, ean, nome, marca, id }) => {
            const saida = { mercado, ean, nome, marca }
            if (id !== undefined) saida.id = id
            return saida
          }),
        )
      }
    }
  }
  return saida
}
