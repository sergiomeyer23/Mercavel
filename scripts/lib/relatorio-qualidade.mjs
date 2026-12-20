// Relatorio de qualidade da base publicada (src/data). Observabilidade do dado:
// a coleta ja falhou em silencio e o site serviu preco velho por 2 dias — este
// relatorio transforma "parece que esta tudo bem" em numero conferivel.
//
// analisarBase e' pura (recebe produtos/precos/coletas e o instante) pra dar pra testar;
// quem le arquivo e imprime e' scripts/relatorio-qualidade.mjs.

const HORAS_ATE_VENCER = 36 // coleta diaria: passou disso, algum mercado ficou pra tras
const RAZAO_SUSPEITA = 2 // maior preco >= 2x o menor: casamento errado ou pacote x unidade

export function analisarBase({ produtos, precos, coletas, agora = new Date() }) {
  const porProduto = new Map()
  const precosPorMercado = {}
  for (const preco of precos) {
    if (!preco.a) continue
    precosPorMercado[preco.m] = (precosPorMercado[preco.m] ?? 0) + 1
    if (!porProduto.has(preco.p)) porProduto.set(preco.p, [])
    porProduto.get(preco.p).push(preco)
  }

  const mercadosPorProduto = {}
  const spreadsSuspeitos = []
  for (const produto of produtos) {
    const ofertas = porProduto.get(produto.id) ?? []
    const mercados = new Set(ofertas.map((o) => o.m)).size
    mercadosPorProduto[mercados] = (mercadosPorProduto[mercados] ?? 0) + 1
    const valores = ofertas.map((o) => o.v)
    if (valores.length >= 2) {
      const razao = Math.max(...valores) / Math.min(...valores)
      if (razao >= RAZAO_SUSPEITA) {
        spreadsSuspeitos.push({ id: produto.id, nome: produto.n, menor: Math.min(...valores), maior: Math.max(...valores), razao })
      }
    }
  }
  spreadsSuspeitos.sort((a, b) => b.razao - a.razao)

  // duplicado exato que escapou do 3o passe: mesmo nome, marca e tamanho com ids diferentes
  const chaves = new Map()
  for (const p of produtos) {
    const chave = `${(p.n ?? '').toLowerCase()}|${(p.b ?? '').toLowerCase()}|${p.q}|${p.u}`
    chaves.set(chave, (chaves.get(chave) ?? 0) + 1)
  }
  const duplicadosExatos = [...chaves.values()].filter((n) => n > 1).length

  const idadeColetasHoras = {}
  const alertas = []
  for (const [mercado, quando] of Object.entries(coletas)) {
    const idade = (agora - new Date(quando)) / 3_600_000
    idadeColetasHoras[mercado] = Math.round(idade * 10) / 10
    if (idade > HORAS_ATE_VENCER) alertas.push(`coleta do ${mercado} com ${idadeColetasHoras[mercado]}h (limite ${HORAS_ATE_VENCER}h)`)
  }
  if (duplicadosExatos > 0) alertas.push(`${duplicadosExatos} grupos de duplicados exatos na base`)

  return {
    produtos: produtos.length,
    precosComEstoque: [...porProduto.values()].reduce((n, ofertas) => n + ofertas.length, 0),
    precosPorMercado,
    mercadosPorProduto,
    spreadsSuspeitos,
    duplicadosExatos,
    semMarca: produtos.filter((p) => !p.b).length,
    semFoto: produtos.filter((p) => !p.i).length,
    semCategoria: produtos.filter((p) => !p.c).length,
    descricaoComEntidadeHtml: produtos.filter((p) => p.d && /&[a-z]+;/.test(p.d)).length,
    idadeColetasHoras,
    alertas,
  }
}
