// Unificação de produtos duplicados (3º passe do montar-base).
// Decide QUAIS produtos fundem; o montar-base aplica (ele tem as ofertas do catálogo).
// Modos: (a) matcher sobre todos os produtos; (c) passe estrito por igualdade de
// (nome, marca, tamanho do registro). O modo (b) (órfãos -> produtos existentes)
// fica para depois que (a) e (c) estiverem estáveis.

import { casarOrfaos, semContradicao, tamanhoBase } from './casar-por-nome.mjs'
import { semAcento } from './texto.mjs'

// No mesmo mercado o mesmo EAN pode aparecer em mais de um item: fica o que tem estoque
// e, depois, o mais barato. Mesma regra do 1º passe (montar-base).
export const eMelhor = (novo, atual) =>
  !atual || (novo.disponivel && !atual.disponivel) || (novo.disponivel === atual.disponivel && novo.preco < atual.preco)

// União de ofertas por mercado, resolvendo o mercado compartilhado por eMelhor.
export function fundirOfertas(ofertasA, ofertasB) {
  const fundidas = { ...ofertasA }
  for (const [mercado, oferta] of Object.entries(ofertasB)) {
    if (eMelhor(oferta, fundidas[mercado])) fundidas[mercado] = oferta
  }
  return fundidas
}

// Sobrevivente: tem EAN de verdade ganha; senão, o menor id. Nada volátil (nem contagem
// de mercados, nem preço) entra — senão o sobrevivente trocaria a cada coleta e a URL
// do produto mudaria junto.
export function escolherSobrevivente(ids, temEan) {
  return [...ids].sort((a, b) => {
    if (temEan(a) !== temEan(b)) return temEan(a) ? -1 : 1
    return a < b ? -1 : a > b ? 1 : 0
  })[0]
}

function unirIds(pares) {
  const pai = new Map()
  const achar = (x) => {
    if (!pai.has(x)) pai.set(x, x)
    let r = x
    while (pai.get(r) !== r) r = pai.get(r)
    return r
  }
  for (const [a, b] of pares) {
    const ra = achar(a)
    const rb = achar(b)
    if (ra !== rb) pai.set(ra, rb)
  }
  const grupos = new Map()
  for (const id of pai.keys()) {
    const r = achar(id)
    if (!grupos.has(r)) grupos.set(r, [])
    grupos.get(r).push(id)
  }
  return [...grupos.values()].filter((g) => g.length > 1)
}

// Modo (a): roda o matcher sobre todos os produtos (um item por produto x mercado com
// estoque, com o id do produto no lugar do EAN). Devolve grupos de ids (2+) que são
// o mesmo produto. itens: [{ mercado, id, nome, marca, tamanho }] — tamanho é o
// (q, u) do registro em unidade-base.
export function gruposDoMatcher(itens) {
  const pares = []
  for (const grupo of casarOrfaos(itens)) {
    const ids = [...new Set(grupo.map((g) => g.id).filter(Boolean))]
    for (let i = 1; i < ids.length; i++) pares.push([ids[0], ids[i]])
  }
  return unirIds(pares)
}

// Modo (c): agrupa por (nome normalizado, marca normalizada, tamanho do registro).
// É o que pega os gêmeos idênticos que o matcher não propõe (empate entre os dois ids
// nos mesmos mercados: Nívea, Nozes) e os sem tamanho parseável no nome (Intimus,
// "8 Unidades"). Devolve [{ ids, motivo }] — motivo é o porquê de NÃO fundir, ou
// null quando funde. produtos: registros compactos { id, n, b, q, u }.
export function gruposEstritos(produtos) {
  const grupos = new Map()
  for (const p of produtos) {
    const nome = semAcento(p.n ?? '').replace(/[^a-z0-9]+/g, ' ').trim()
    const marca = semAcento(p.b ?? '').replace(/[^a-z0-9]/g, '')
    const tam = tamanhoBase(p.q, p.u)
    if (!nome || !marca || !tam) continue
    const chave = `${nome}|${marca}|${tam.tipo}|${tam.valor}`
    if (!grupos.has(chave)) grupos.set(chave, [])
    grupos.get(chave).push(p)
  }
  const saida = []
  for (const lista of grupos.values()) {
    const ids = [...new Set(lista.map((p) => p.id))]
    if (ids.length < 2) continue
    let motivo = null
    for (let i = 0; i < lista.length && !motivo; i++) {
      for (let j = i + 1; j < lista.length; j++) {
        motivo = semContradicao(lista[i].n, lista[j].n)
        if (motivo) break
      }
    }
    saida.push({ ids, motivo })
  }
  return saida
}
