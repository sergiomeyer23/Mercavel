/**
 * Historico de precos dos ultimos dias, gravado em src/data/historico/*.json a cada coleta (montar-base).
 * Fica em arquivos separados pra nao mudar o formato de prices.json nem de coletas.json.
 *
 * Formato de cada parte (so guarda as mudancas, pra o arquivo ficar pequeno):
 *   { "<produto>": { "<mercado>": [["2026-12-01", 12.9], ["2026-12-03", 11.5], ["2026-12-05", null]] } }
 * cada ponto e' o dia (horario de Brasilia) a partir do qual o preco passou a valer naquele mercado;
 * null = o mercado deixou de ter o produto com estoque.
 */

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

export const DIAS_DO_HISTORICO = 30

const formatoDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// "2026-12-03T01:00:00Z" -> "2026-12-02" (ainda era dia 2 em Cascavel)
export function diaDeBrasilia(iso) {
  return formatoDia.format(new Date(iso))
}

export function somarDias(dia, n) {
  const data = new Date(`${dia}T12:00:00Z`)
  data.setUTCDate(data.getUTCDate() + n)
  return data.toISOString().slice(0, 10)
}

function gravarPonto(historico, produto, mercado, dia, valor) {
  const doProduto = (historico[produto] ??= {})
  const serie = (doProduto[mercado] ??= [])
  const ultimo = serie.at(-1)
  if (!ultimo) {
    if (valor !== null) serie.push([dia, valor])
  } else if (dia < ultimo[0] || ultimo[1] === valor) {
    // coleta mais velha que a ultima gravada, ou nada mudou
  } else if (ultimo[0] === dia) {
    // segunda coleta no mesmo dia: vale a mais recente
    ultimo[1] = valor
    const anterior = serie.at(-2)
    if (anterior && anterior[1] === valor) serie.pop()
    if (serie.length === 1 && serie[0][1] === null) serie.pop()
  } else {
    serie.push([dia, valor])
  }
  if (serie.length === 0) delete doProduto[mercado]
  if (Object.keys(doProduto).length === 0) delete historico[produto]
}

/**
 * Junta uma coleta ao historico (sem alterar o original).
 * precos: o prices.json compacto ({ p, m, v, a, d? data da leitura do item }); coletas: { mercado: ISO da coleta }.
 * Mercado sem coleta nessa rodada fica como estava (falha na coleta nao vira "sem estoque").
 */
export function registrarColeta(historico, precos, coletas) {
  const novo = structuredClone(historico ?? {})
  const vistos = new Set()
  for (const preco of precos) {
    if (!coletas[preco.m]) continue
    vistos.add(`${preco.p}\u0000${preco.m}`)
    gravarPonto(novo, preco.p, preco.m, diaDeBrasilia(preco.d ?? coletas[preco.m]), preco.a ? preco.v : null)
  }
  // o que sumiu da base nos mercados coletados deixa de ter preco
  for (const [produto, mercados] of Object.entries(novo)) {
    for (const mercado of Object.keys(mercados)) {
      if (coletas[mercado] && !vistos.has(`${produto}\u0000${mercado}`)) {
        gravarPonto(novo, produto, mercado, diaDeBrasilia(coletas[mercado]), null)
      }
    }
  }
  return novo
}

/**
 * Deixa so os ultimos `dias` dias ate `hoje` ("AAAA-MM-DD"). O preco que valia antes da janela
 * vira um ponto no primeiro dia dela, pra o grafico comecar com o valor certo.
 */
export function podarHistorico(historico, hoje, dias = DIAS_DO_HISTORICO) {
  const inicio = somarDias(hoje, -(dias - 1))
  const saida = {}
  for (const [produto, mercados] of Object.entries(historico)) {
    for (const [mercado, serie] of Object.entries(mercados)) {
      const antes = serie.filter((ponto) => ponto[0] < inicio).at(-1)
      const dentro = serie.filter((ponto) => ponto[0] >= inicio)
      const nova = []
      if (antes && antes[1] !== null && dentro[0]?.[0] !== inicio) nova.push([inicio, antes[1]])
      nova.push(...dentro.map((ponto) => [...ponto]))
      while (nova.length > 0 && nova[0][1] === null) nova.shift()
      if (nova.length > 0) (saida[produto] ??= {})[mercado] = nova
    }
  }
  return saida
}

// O historico inteiro passa de 1 MB, entao vai dividido em PARTES_DO_HISTORICO arquivos
// (src/data/historico/00.json ...): a pagina do produto baixa so o pedaco dele.
// A mesma conta esta em src/historico.ts (o teste confere que as duas batem).
export const PARTES_DO_HISTORICO = 32

// FNV-1a de 32 bits: rapido e espalha bem os ids
export function parteDoProduto(id) {
  let hash = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return String(hash % PARTES_DO_HISTORICO).padStart(2, '0')
}

// { "00": {...}, "01": {...}, ... } sempre com todas as partes (parte vazia vira {})
export function dividirEmPartes(historico) {
  const partes = {}
  for (let i = 0; i < PARTES_DO_HISTORICO; i++) partes[String(i).padStart(2, '0')] = {}
  for (const [produto, mercados] of Object.entries(historico)) partes[parteDoProduto(produto)][produto] = mercados
  return partes
}

// le todas as partes gravadas em `pasta` e junta num objeto so (pasta vazia ou ausente = {})
export async function lerHistorico(pasta) {
  const arquivos = await readdir(pasta).catch(() => [])
  const historico = {}
  for (const arquivo of arquivos.filter((a) => a.endsWith('.json'))) {
    Object.assign(historico, JSON.parse(await readFile(join(pasta, arquivo), 'utf8')))
  }
  return historico
}

export async function gravarHistorico(pasta, historico) {
  await mkdir(pasta, { recursive: true })
  for (const [parte, conteudo] of Object.entries(dividirEmPartes(historico))) {
    await writeFile(join(pasta, `${parte}.json`), JSON.stringify(conteudo) + '\n')
  }
}

// Migra o historico de precos dos perdedores para o vencedor, antes de registrarColeta.
// Por fusao, por perdedor, por mercado: mercado so no perdedor -> a serie inteira muda
// de dono; mercado nos dois -> fica a serie do vencedor, a do perdedor some. Sem isso,
// o grafico do vencedor comecaria vazio na data da fusao (e o historico do perdedor
// sumiria junto com o produto em manterProdutos).
// fusoes: [{ vencedor, perdedores: [{ id, ean }] }].
export function migrarFusoes(historico, fusoes) {
  const novo = structuredClone(historico ?? {})
  for (const fusao of fusoes) {
    const vencedor = fusao.vencedor
    const doVencedor = (novo[vencedor] ??= {})
    for (const perdedor of fusao.perdedores ?? []) {
      const doPerdedor = novo[perdedor.id]
      if (!doPerdedor) continue
      for (const [mercado, serie] of Object.entries(doPerdedor)) {
        if (!(mercado in doVencedor)) doVencedor[mercado] = serie
      }
      delete novo[perdedor.id]
    }
    if (Object.keys(doVencedor).length === 0) delete novo[vencedor]
  }
  return novo
}

// mercado que mudou de fonte (ex: de loja de outra cidade): os precos antigos nao sao comparaveis
export function esquecerMercados(historico, mercados) {
  const saida = {}
  for (const [produto, series] of Object.entries(historico)) {
    const ficam = Object.entries(series).filter(([mercado]) => !mercados.includes(mercado))
    if (ficam.length > 0) saida[produto] = Object.fromEntries(ficam)
  }
  return saida
}

// so os produtos que estao na base do site (o resto nao tem pagina pra mostrar o historico)
export function manterProdutos(historico, ids) {
  const manter = new Set(ids)
  return Object.fromEntries(Object.entries(historico).filter(([produto]) => manter.has(produto)))
}

// dia mais recente entre as coletas ({ mercado: ISO })
export function ultimoDia(coletas) {
  const dias = Object.values(coletas).map(diaDeBrasilia).sort()
  return dias.at(-1) ?? null
}
