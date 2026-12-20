// Avaliacao do casamento por nome contra um conjunto de ouro rotulado a mao
// (dados/avaliacao-pareamento.json). E' a regua do matcher: sem ela, mudar uma
// regra e' achismo — melhora um caso e quebra outro sem ninguem ver.
//
// Cada par do conjunto: { a: {nome, marca}, b: {nome, marca}, mesmo: true|false, motivo }
// O par roda pelo casarOrfaos como se fossem dois mercados; casou = previu "mesmo produto".
// Precisao = dos que casaram, quantos eram mesmo. Revocacao = dos que eram mesmo, quantos casaram.
// Casamento errado (falso positivo) e' o erro caro: mostra preco de outro produto como se fosse o mesmo.

import { casarOrfaos } from './casar-por-nome.mjs'

export function avaliarPares(pares) {
  const erros = []
  let vp = 0 // casou e era o mesmo
  let fp = 0 // casou e era diferente (preco do produto errado no site)
  let fn = 0 // nao casou e era o mesmo (produto duplicado na base)
  let vn = 0 // nao casou e era diferente
  for (const par of pares) {
    const grupos = casarOrfaos([
      { mercado: 'a', ean: 'avaliacao-a', nome: par.a.nome, marca: par.a.marca },
      { mercado: 'b', ean: 'avaliacao-b', nome: par.b.nome, marca: par.b.marca },
    ])
    const casou = grupos.length > 0
    if (casou && par.mesmo) vp++
    else if (casou && !par.mesmo) {
      fp++
      erros.push({ tipo: 'casou-errado', ...par })
    } else if (!casou && par.mesmo) {
      fn++
      erros.push({ tipo: 'nao-casou', ...par })
    } else vn++
  }
  const precisao = vp + fp === 0 ? 1 : vp / (vp + fp)
  const revocacao = vp + fn === 0 ? 1 : vp / (vp + fn)
  const f1 = precisao + revocacao === 0 ? 0 : (2 * precisao * revocacao) / (precisao + revocacao)
  return { total: pares.length, vp, fp, fn, vn, precisao, revocacao, f1, erros }
}
