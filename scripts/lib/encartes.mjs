// Preco de clube publicado so no encarte oficial do mercado (Muffato e Atacadao), sem login.
// O encarte e' imagem: a leitura e' feita por pessoa e fica em dados/encartes-clube.json, com a fonte e a
// validade de cada um. O montar so aplica o que ainda vale. Como ler um encarte novo: docs/clubes.md.

// Preco normal do encarte longe do coletado: embalagem ou produto mudou, entao o item nao e' usado.
const DIFERENCA_MAXIMA = 0.25

const ehDia = (texto) => /^\d{4}-\d{2}-\d{2}$/.test(texto ?? '')

const itemValido = (item) =>
  item?.precoNormal > 0 &&
  item.precoClube > 0 &&
  item.precoClube < item.precoNormal &&
  Array.isArray(item.eans) &&
  item.eans.length > 0

/**
 * Poe o preco de clube dos encartes vigentes nas ofertas coletadas (porEan: ean -> { mercado -> item }).
 * O preco normal coletado nunca muda. Com o mesmo produto em dois encartes, vale o que vem antes na lista.
 * Devolve os avisos e, por mercado, quantos codigos de barras o encarte tinha e quantos foram usados.
 */
export function aplicarEncartes(porEan, dados, clubePorMercado, hoje) {
  const avisos = []
  const contagem = {}
  const encartes = Array.isArray(dados?.encartes) ? dados.encartes : []

  for (const [mercado, clube] of Object.entries(clubePorMercado)) {
    const total = (contagem[mercado] = { noEncarte: 0, usados: 0, semProduto: 0, precoDistante: 0 })
    const doMercado = encartes.filter((e) => e?.mercado === mercado)
    const legiveis = doMercado.filter((e) => ehDia(e.de) && ehDia(e.ate) && Array.isArray(e.itens))
    if (legiveis.length < doMercado.length) {
      avisos.push(`${mercado}: ${doMercado.length - legiveis.length} encartes ilegiveis (validade ou itens)`)
    }
    const vigentes = legiveis.filter((e) => e.de <= hoje && hoje <= e.ate)
    if (vigentes.length === 0) {
      const ultimo = legiveis.map((e) => e.ate).sort().at(-1)
      avisos.push(
        `${mercado}: nenhum encarte do ${clube} vigente (${ultimo ? `o ultimo lido vale ate ${ultimo}` : 'nenhum lido'}); leia o novo`,
      )
      continue
    }

    const vistos = new Set()
    let ruins = 0
    for (const encarte of vigentes) {
      for (const item of encarte.itens) {
        if (!itemValido(item)) {
          ruins++
          continue
        }
        for (const ean of item.eans) {
          if (vistos.has(ean)) continue
          vistos.add(ean)
          total.noEncarte++
          const oferta = porEan.get(ean)?.[mercado]
          if (!oferta) {
            total.semProduto++
            continue
          }
          if (Math.abs(oferta.preco / item.precoNormal - 1) > DIFERENCA_MAXIMA) {
            total.precoDistante++
            continue
          }
          // igual ou maior que o normal de hoje nao e' vantagem: fica so o normal
          if (item.precoClube >= oferta.preco) continue
          const condicao = item.condicao ?? encarte.condicao
          oferta.precoClube = item.precoClube
          oferta.clube = clube
          oferta.clubeAte = encarte.ate
          if (condicao) oferta.condicaoClube = condicao
          total.usados++
        }
      }
    }
    if (ruins > 0) avisos.push(`${mercado}: ${ruins} itens de encarte invalidos, ignorados`)
  }
  return { contagem, avisos }
}
