#!/usr/bin/env node
// Checa o volume diário de `mavi_conversas` a partir de uma exportação da
// tabela (CSV ou JSON, feita pelo Sérgio no SQL Editor/Table Editor — a chave
// pública não lê a tabela, então não existe consulta automática sem segredo).
//
// Uso:
//   node scripts/checar-volume-conversas.mjs <export.csv|export.json>
//     [--dia 2026-12-31] [--multiplicador 3] [--limite 500]
//
// O "dia" é o dia de São Paulo. Sem --dia, usa o dia mais recente da
// exportação. Alerta quando o dia passa de --multiplicador x a média dos 7
// dias anteriores presentes na exportação; sem histórico, alerta acima de
// --limite linhas/dia. Saída: 0 = normal, 2 = alerta, 1 = erro de uso/leitura.
// Guia completo: src/mavi/REGISTRO-CONVERSAS.md.

import { readFileSync } from 'node:fs'

const FUSO = 'America/Sao_Paulo'
const formatadorDia = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function diaDeSaoPaulo(iso) {
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return null
  return formatadorDia.format(data)
}

/** CSV com aspas e vírgula dentro de campo (o jsonb da exportação tem os dois). */
function lerCsv(texto) {
  const linhas = []
  let campo = ''
  let linha = []
  let dentroDeAspas = false
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]
    if (dentroDeAspas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"'
        i++
      } else if (c === '"') {
        dentroDeAspas = false
      } else {
        campo += c
      }
    } else if (c === '"') {
      dentroDeAspas = true
    } else if (c === ',') {
      linha.push(campo)
      campo = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++
      linha.push(campo)
      campo = ''
      if (linha.some((valor) => valor !== '')) linhas.push(linha)
      linha = []
    } else {
      campo += c
    }
  }
  linha.push(campo)
  if (linha.some((valor) => valor !== '')) linhas.push(linha)
  if (linhas.length < 1) return []
  const [cabecalho, ...dados] = linhas
  return dados.map((valores) =>
    Object.fromEntries(cabecalho.map((coluna, indice) => [coluna.trim(), valores[indice] ?? ''])),
  )
}

function lerExportacao(caminho) {
  const texto = readFileSync(caminho, 'utf8')
  if (caminho.endsWith('.json')) {
    const json = JSON.parse(texto)
    if (!Array.isArray(json)) throw new Error('JSON esperado: uma lista de linhas da tabela')
    return json
  }
  return lerCsv(texto)
}

function opcao(args, nome, padrao) {
  const indice = args.indexOf(nome)
  return indice >= 0 ? args[indice + 1] : padrao
}

const args = process.argv.slice(2)
const caminho = args.find((arg) => !arg.startsWith('--') && !args[args.indexOf(arg) - 1]?.startsWith('--'))
if (!caminho) {
  console.error('uso: node scripts/checar-volume-conversas.mjs <export.csv|export.json> [--dia AAAA-MM-DD]')
  process.exit(1)
}
const multiplicador = Number(opcao(args, '--multiplicador', '3'))
const limiteSemHistorico = Number(opcao(args, '--limite', '500'))

let registros
try {
  registros = lerExportacao(caminho)
} catch (erro) {
  console.error(`não consegui ler a exportação: ${erro.message}`)
  process.exit(1)
}

const porDia = new Map()
for (const registro of registros) {
  const dia = registro.criado_em ? diaDeSaoPaulo(registro.criado_em) : null
  if (!dia) continue
  const balde = porDia.get(dia) ?? { total: 0, filtradas: 0, sessoes: new Set() }
  balde.total++
  if (registro.revisao === 'filtrada') balde.filtradas++
  if (registro.sessao_id) balde.sessoes.add(registro.sessao_id)
  porDia.set(dia, balde)
}

const dias = [...porDia.keys()].sort()
if (dias.length === 0) {
  console.error('exportação sem nenhuma linha com criado_em válido')
  process.exit(1)
}

const diaAlvo = opcao(args, '--dia', dias[dias.length - 1])
const alvo = porDia.get(diaAlvo)
if (!alvo) {
  console.error(`dia ${diaAlvo} não aparece na exportação (dias presentes: ${dias.join(', ')})`)
  process.exit(1)
}

const anteriores = dias.filter((dia) => dia < diaAlvo).slice(-7)
const mediaAnterior =
  anteriores.length > 0
    ? anteriores.reduce((soma, dia) => soma + porDia.get(dia).total, 0) / anteriores.length
    : null

const percentualFiltradas = alvo.total > 0 ? (alvo.filtradas / alvo.total) * 100 : 0
console.log(`mavi_conversas em ${diaAlvo} (${FUSO}):`)
console.log(`  linhas no dia: ${alvo.total}`)
console.log(`  filtradas: ${alvo.filtradas} (${percentualFiltradas.toFixed(1)}%)`)
console.log(`  sessões distintas: ${alvo.sessoes.size}`)
if (mediaAnterior !== null) {
  console.log(`  média dos ${anteriores.length} dias anteriores: ${mediaAnterior.toFixed(1)} linhas/dia`)
}

let alerta = null
if (mediaAnterior !== null && mediaAnterior > 0 && alvo.total > multiplicador * mediaAnterior) {
  alerta = `${alvo.total} linhas é mais de ${multiplicador}x a média de ${mediaAnterior.toFixed(1)}/dia`
} else if (mediaAnterior === null && alvo.total > limiteSemHistorico) {
  alerta = `${alvo.total} linhas passa do limite sem histórico de ${limiteSemHistorico}/dia`
}

if (alerta) {
  console.log(
    `ALERTA DE VOLUME: ${alerta}. Suspeita de flood: conferir a fila de revisão antes de qualquer treino.`,
  )
  process.exit(2)
}
console.log('volume dentro do esperado.')
