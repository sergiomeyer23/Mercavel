// Preços de farmácia raspados dos sites (Farmavel), em `src/data/farmacia-precos.json`.
//
// Cada item é um preço que um coletor tirou do site de uma farmácia de Cascavel:
//   {"ean": "...", "nome": "...", "marca": "...", "farmacia": "...", "preco": 12.90, "dataColeta": "2026-12-07"}
// Só aparece na página o que está no JSON — farmácia sem cobertura não é
// inventada nem listada. Com o arquivo vazio, a página mostra estado vazio
// honesto e o envio colaborativo continua sendo o caminho pra trazer preços.
//
// O envio colaborativo usa a mesma tabela `envios` do Mercavel (ver
// docs/verticais.md): o remédio e a farmácia viram ids com o prefixo `farma-`,
// pra não colidir com os ids de produtos e mercados da base de supermercados.

export interface PrecoFarmacia {
  ean: string
  nome: string
  marca: string
  farmacia: string
  preco: number
  /** data da coleta, ISO (AAAA-MM-DD ou com hora) */
  dataColeta: string
}

const textoValido = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

// só entra o que tem forma de preço: nome, farmácia, preço > 0 e data válida.
export function validarPrecosFarmacia(dados: unknown): PrecoFarmacia[] {
  if (!Array.isArray(dados)) return []
  const validos: PrecoFarmacia[] = []
  for (const item of dados as Record<string, unknown>[]) {
    if (typeof item !== 'object' || item === null) continue
    const preco = Number(item.preco)
    const dataColeta = typeof item.dataColeta === 'string' ? item.dataColeta : ''
    if (!textoValido(item.nome) || !textoValido(item.farmacia)) continue
    if (!Number.isFinite(preco) || preco <= 0 || Number.isNaN(Date.parse(dataColeta))) continue
    validos.push({
      ean: typeof item.ean === 'string' ? item.ean.trim() : '',
      nome: (item.nome as string).trim(),
      marca: typeof item.marca === 'string' ? (item.marca as string).trim() : '',
      farmacia: (item.farmacia as string).trim(),
      preco,
      dataColeta,
    })
  }
  return validos
}

/** Farmácias que têm pelo menos um preço no JSON (só o que existe, nada inventado). */
export function farmaciasComPrecos(precos: PrecoFarmacia[]): string[] {
  return [...new Set(precos.map((p) => p.farmacia))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}

/** Data da coleta mais recente entre os preços (null sem nenhum preço). */
export function ultimaAtualizacao(precos: PrecoFarmacia[]): string | null {
  let maior = 0
  for (const p of precos) {
    const t = Date.parse(p.dataColeta)
    if (!Number.isNaN(t) && t > maior) maior = t
  }
  return maior ? new Date(maior).toISOString().slice(0, 10) : null
}

// Nenhum nome de farmácia é fixo no código: a cobertura que a página mostra
// deriva só do JSON (farmaciasComPrecos). O campo do formulário aceita
// qualquer nome digitado — a lista de farmácias com site e preços (São João,
// Estrela, Nissei, Preço Popular, Drogasil, Pague Menos, Panvel) é só o
// levantamento que alimenta os coletores, não uma lista na página.

/**
 * Nome digitado ("Dipirona 500mg 20cp", "São João") -> id que o banco aceita
 * (`farma-dipirona-500mg-20cp`, `farma-sao-joao`): minúsculo, sem acento, só
 * [a-z0-9-], com o prefixo `farma-` pra não colidir com produto/mercado do
 * Mercavel. O trigger `validar_envio` aceita texto livre nesse formato.
 */
export function slugParaIdFarmacia(texto: string): string {
  const slug = texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90)
  return `farma-${slug || 'sem-nome'}`
}
