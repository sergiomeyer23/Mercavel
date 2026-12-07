// busca de produto por código de barras (EAN), sem baixar a base inteira:
// só os mapas ean-produtos.json (produto -> EAN) e fusoes.json (apelidos) entram,
// os dois carregados sob demanda. O mesmo lookup serve ao seletor de /contribuir
// e ao escaneamento da home e da busca.

// só dígitos; o EAN-13 lido pode vir com zero à esquerda, mas a base guarda sem ele
export function normalizarEan(codigo: string): string {
  return codigo.replace(/\D/g, '').replace(/^0+/, '')
}

// id do produto pelo EAN já normalizado: direto primeiro, depois o apelido de fundido
export function idPorEan(
  ean: string,
  eanPorProduto: Record<string, string>,
  porEan: Record<string, string>,
): string | undefined {
  const direto = Object.keys(eanPorProduto).find((chave) => eanPorProduto[chave] === ean)
  return direto ?? porEan[ean]
}

// resolve o id a partir do código lido ou digitado (carrega os mapas sob demanda)
export async function idDoProdutoPorEan(codigo: string): Promise<string | undefined> {
  const ean = normalizarEan(codigo)
  if (!ean) return undefined
  const eanPorProduto = (await import('./data/ean-produtos.json')).default as Record<string, string>
  const direto = Object.keys(eanPorProduto).find((chave) => eanPorProduto[chave] === ean)
  if (direto) return direto
  const fusoes = (await import('./data/fusoes.json')).default as { porEan?: Record<string, string> }
  return fusoes.porEan?.[ean]
}
