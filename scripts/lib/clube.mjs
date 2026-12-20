/**
 * Campos compactos do preco de clube de uma oferta (chaves descritas no montar-base). Vazio quando nao ha
 * preco de clube, quando ele nao e' menor que o normal ou quando a oferta ja venceu: assim a base so
 * muda nas linhas que tem clube, e coleta antiga (sem os campos) continua valendo.
 */
export function camposDoClube(oferta, clubeDoMercado, hoje) {
  const { preco, precoClube, condicaoClube, clubeAte } = oferta
  const clube = oferta.clube ?? clubeDoMercado
  if (!clube || !(precoClube > 0 && precoClube < preco)) return {}
  if (clubeAte && clubeAte < hoje) return {}
  return {
    vc: precoClube,
    cl: clube,
    ...(condicaoClube ? { cc: condicaoClube } : {}),
    ...(clubeAte ? { cf: clubeAte } : {}),
  }
}
