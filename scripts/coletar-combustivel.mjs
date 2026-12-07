/**
 * Baixa o Levantamento de Preços de Combustíveis da ANP (dados abertos, ultimas
 * 4 semanas), filtra so o municipio de Cascavel/PR e grava src/data/postos.json,
 * que alimenta a aba de combustiveis do site.
 *
 *   node scripts/coletar-combustivel.mjs
 *
 * Fonte (CSVs abertos, separador `;`, UTF-8 com BOM, uma linha por preco numa
 * revenda, por produto e data de coleta):
 *   https://www.gov.br/anp/pt-br/centrais-de-conteudo/dados-abertos/arquivos/shpc/qus/
 *   - ultimas-4-semanas-gasolina-etanol.csv
 *   - ultimas-4-semanas-diesel-gnv.csv
 *   - ultimas-4-semanas-glp.csv
 *
 * Idempotente: roda de novo sobre os mesmos CSVs e grava o mesmo arquivo
 * (ordenacao deterministica). Se Cascavel vier vazio ou algum CSV falhar,
 * nao grava nada e sai com erro. Sem nenhuma dependencia externa: so fetch
 * global e fs do Node.
 *
 * Formato de saida (um item por linha do CSV filtrada, sem metadados):
 *   { cnpj, nome, bandeira, endereco, bairro, combustivel, preco, dataColeta }
 *   preco e' numero (6.19), dataColeta e' ISO (AAAA-MM-DD). Campo que nao
 *   existe no CSV vira string vazia; nada aqui e' inventado.
 *
 * Atencao: o CSV tem campos entre aspas com `;` dentro (ex: Complemento
 * "LOTE: 04;"), entao o parser respeita aspas — nao e' um split(';') simples.
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const SAIDA = join(RAIZ, 'src/data/postos.json')

const BASE_ANP = 'https://www.gov.br/anp/pt-br/centrais-de-conteudo/dados-abertos/arquivos/shpc/qus'
const FONTES = [
  'ultimas-4-semanas-gasolina-etanol.csv',
  'ultimas-4-semanas-diesel-gnv.csv',
  'ultimas-4-semanas-glp.csv',
]

// nome do produto no CSV -> nome claro no site
const COMBUSTIVEIS = {
  GASOLINA: 'Gasolina Comum',
  'GASOLINA ADITIVADA': 'Gasolina Aditivada',
  ETANOL: 'Etanol',
  DIESEL: 'Diesel Comum',
  'DIESEL S10': 'Diesel S10',
  GNV: 'GNV',
  GLP: 'GLP',
}

// Divide uma linha do CSV respeitando campos entre aspas ("..." com ; dentro
// e "" escapando aspas). Devolve os campos sem as aspas externas.
function dividirLinha(linha) {
  const campos = []
  let campo = ''
  let entreAspas = false
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i]
    if (entreAspas) {
      if (c === '"') {
        if (linha[i + 1] === '"') {
          campo += '"'
          i++
        } else {
          entreAspas = false
        }
      } else {
        campo += c
      }
    } else if (c === '"') {
      entreAspas = true
    } else if (c === ';') {
      campos.push(campo)
      campo = ''
    } else {
      campo += c
    }
  }
  campos.push(campo)
  return campos
}

// Quebra o texto em linhas (tambem respeita aspas, pra nao cortar um campo
// que tenha quebra de linha dentro) e devolve a lista de registros.
function lerCsv(texto) {
  const semBom = texto.replace(/^\uFEFF/, '')
  const linhas = []
  let linha = ''
  let entreAspas = false
  for (let i = 0; i < semBom.length; i++) {
    const c = semBom[i]
    if (c === '"') entreAspas = !entreAspas
    if (c === '\n' && !entreAspas) {
      linhas.push(linha.replace(/\r$/, ''))
      linha = ''
    } else {
      linha += c
    }
  }
  if (linha.length > 0) linhas.push(linha.replace(/\r$/, ''))
  const cabecalho = dividirLinha(linhas[0]).map((h) => h.trim())
  const registros = []
  for (const l of linhas.slice(1)) {
    if (!l.trim()) continue
    const campos = dividirLinha(l)
    const registro = {}
    cabecalho.forEach((nome, i) => {
      registro[nome] = (campos[i] ?? '').trim()
    })
    registros.push(registro)
  }
  return registros
}

const espaco = (texto) => texto.replace(/\s+/g, ' ').trim()

// DD/MM/AAAA -> AAAA-MM-DD; devolve null se nao for uma data valida
function dataIso(texto) {
  const partes = texto.split('/')
  if (partes.length !== 3) return null
  const [dia, mes, ano] = partes.map(Number)
  if (!dia || !mes || !ano || dia > 31 || mes > 12) return null
  const iso = `${String(ano).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`
  return Number.isNaN(Date.parse(iso)) ? null : iso
}

function enderecoDe(registro) {
  const rua = espaco(registro['Nome da Rua'] ?? '')
  const numero = espaco(registro['Numero Rua'] ?? '')
  const complemento = espaco(registro['Complemento'] ?? '')
  if (!rua && !numero) return ''
  const base = [rua, numero].filter(Boolean).join(', ')
  return complemento ? `${base} - ${complemento}` : base
}

const postos = []
const porCombustivel = {}

for (const fonte of FONTES) {
  const url = `${BASE_ANP}/${fonte}`
  console.log(`baixando ${fonte}...`)
  const resposta = await fetch(url)
  if (!resposta.ok) {
    console.error(`falhou ${url}: HTTP ${resposta.status}`)
    process.exit(1)
  }
  const registros = lerCsv(await resposta.text())
  console.log(`  ${registros.length} linhas`)
  let deCascavel = 0
  for (const registro of registros) {
    if (registro['Municipio']?.trim().toUpperCase() !== 'CASCAVEL') continue
    if (registro['Estado - Sigla']?.trim().toUpperCase() !== 'PR') continue
    deCascavel++
    const combustivel = COMBUSTIVEIS[registro['Produto']?.trim().toUpperCase() ?? '']
    if (!combustivel) {
      console.warn(`  aviso: produto desconhecido ignorado: ${registro['Produto']}`)
      continue
    }
    const preco = Number((registro['Valor de Venda'] ?? '').replace(',', '.'))
    if (!(preco > 0)) {
      console.warn(`  aviso: preco invalido ignorado: ${registro['Revenda']} / ${registro['Produto']} / ${registro['Data da Coleta']}`)
      continue
    }
    const dataColeta = dataIso(registro['Data da Coleta'] ?? '')
    if (!dataColeta) {
      console.warn(`  aviso: data invalida ignorada: ${registro['Revenda']} / ${registro['Produto']} / ${registro['Data da Coleta']}`)
      continue
    }
    postos.push({
      cnpj: espaco(registro['CNPJ da Revenda'] ?? ''),
      nome: espaco(registro['Revenda'] ?? ''),
      bandeira: espaco(registro['Bandeira'] ?? ''),
      endereco: enderecoDe(registro),
      bairro: espaco(registro['Bairro'] ?? ''),
      combustivel,
      preco: Math.round(preco * 100) / 100,
      dataColeta,
    })
    porCombustivel[combustivel] = (porCombustivel[combustivel] ?? 0) + 1
  }
  console.log(`  ${deCascavel} linhas de Cascavel/PR`)
}

// trava de seguranca: base vazia e' sintoma de CSV mudado ou ANP fora do ar, nao de falta de posto
if (postos.length === 0) {
  console.error('nenhum preco de Cascavel/PR nos CSVs da ANP — nada foi gravado')
  process.exit(1)
}

// ordenacao deterministica: combustivel, posto, coleta mais recente primeiro
postos.sort(
  (a, b) =>
    a.combustivel.localeCompare(b.combustivel, 'pt-BR') ||
    a.nome.localeCompare(b.nome, 'pt-BR') ||
    b.dataColeta.localeCompare(a.dataColeta) ||
    a.preco - b.preco,
)

await mkdir(dirname(SAIDA), { recursive: true })
await writeFile(SAIDA, JSON.stringify(postos) + '\n')

const cnpjs = new Set(postos.map((p) => p.cnpj)).size
const datas = postos.map((p) => p.dataColeta).sort()
console.log(`\npostos distintos (CNPJ): ${cnpjs}`)
console.log('precos por combustivel:', porCombustivel)
console.log(`periodo: ${datas[0]} a ${datas.at(-1)}`)
console.log(`gravado: src/data/postos.json (${postos.length} precos)`)
