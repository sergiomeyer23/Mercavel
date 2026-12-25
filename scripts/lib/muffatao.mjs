// Muffatão (loja Cancelli, na Instabuy): leitura pública de preços, só GET, sem login.
// Só o /sitemap.xml e as páginas /p/ (o .md que a própria loja anuncia em /llms.txt).
// A leitura roda num workflow separado (ler-muffatao.yml): se ela falhar, os outros mercados não sentem.

import { casarOrfaos, comCandidato } from './casar-por-nome.mjs'
import { arquivoVencido, VALIDADE_DIAS } from './leitura.mjs'
import { QUEDA_MAXIMA } from './qualidade.mjs'

export const LOJA = 'https://muffataosupermercado.instabuy.app.br'
export const LOJA_MD = 'https://muffataosupermercado.instabuy.com.br'
export const USER_AGENT = 'api-mercados/0.1 (leitura publica de precos)'
export const ARQUIVO = 'dados/muffatao.json'
export const RESUMO = 'dados/muffatao-resumo.json'

export const PAUSA_MS = 2000
const ESPERAS_429 = [5000, 15000, 45000]
const ERROS_SEGUIDOS = 5
// a lista inteira passa em 7 dias: cada dia relê os comparados e 1/7 do resto, o mais antigo primeiro
const DIAS_DA_VOLTA = 7
// abaixo disso de itens relidos a queda não diz nada
const MINIMO_PARA_A_GUARDA = 20
// categorias da loja que são açougue: o montar-carnes reconhece pela primeira parte do caminho
const DE_ACOUGUE = new Set(['Bovinos', 'Suínos', 'Aves e Frangos'])

/** Recusa da loja (401, 403, 406, 451, captcha, Cloudflare, 429 que persiste): parar, sem contornar. */
export class Bloqueado extends Error {}
class Sumiu extends Error {}

export const caminhoDoSlug = (slug) =>
  slug
    .split('%')
    .map((t) => encodeURIComponent(t).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`))
    .join('%')

export const linkDoSlug = (slug) => `${LOJA_MD}/p/${caminhoDoSlug(slug)}`

const ENTIDADES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" }

export function slugsDoSitemap(xml) {
  const slugs = [...xml.matchAll(/<loc>https?:\/\/[^/<]+\/p\/([^<]+)<\/loc>/g)].map((m) =>
    m[1].replace(/&(amp|lt|gt|quot|apos|#39);/g, (e) => ENTIDADES[e]),
  )
  if (slugs.length === 0) throw new Error('sitemap sem produtos: o site pode ter mudado')
  return [...new Set(slugs)]
}

/**
 * Resposta .md -> campos. Vazio vira null, nada é estimado. `suspeito` = a página mudou de formato
 * (linha de preço estranha ou campo nunca visto, que pode ser promoção ou clube: esses não entram).
 */
export function itemDoMarkdown(md) {
  const nome = md.match(/^# (.+)$/m)?.[1].trim() ?? null
  const cabecalho = md.split('\n## ')[0] // a descrição do produto também tem listas
  const campos = Object.fromEntries([...cabecalho.matchAll(/^- ([^:\n]+): (.+?)\s*$/gm)].map((m) => [m[1], m[2]]))
  const linha = campos['Preço']
  const preco = linha?.match(/^R\$\s([\d.]+,\d{2})(?: por (\S+))?$/)
  const valor = preco ? Number(preco[1].replaceAll('.', '').replace(',', '.')) : null
  const conhecidos = ['Preço', 'Disponibilidade', 'Categoria', 'Marca', 'Página do produto']
  return {
    nome,
    preco: valor > 0 && valor < 5000 ? valor : null,
    estoque: campos.Disponibilidade === 'em estoque',
    porKg: preco?.[2] === 'kg',
    categoria: campos.Categoria ?? null,
    marca: campos.Marca ?? null,
    suspeito: (linha !== undefined && !(valor > 0 && valor < 5000)) || Object.keys(campos).some((k) => !conhecidos.includes(k)),
  }
}

// arquivo versionado: uma linha por item, em ordem de slug, pra o git guardar só o que mudou
const COLUNAS = ['slug', 'nome', 'preco', 'estoque', 'porKg', 'categoria', 'marca', 'lidoEm']

export function escreverArquivo(itens) {
  const linhas = [...itens.values()]
    .sort((a, b) => (a.slug < b.slug ? -1 : 1))
    .map((i) => JSON.stringify(COLUNAS.map((c) => (typeof i[c] === 'boolean' ? Number(i[c]) : i[c]))))
  return `{"colunas":${JSON.stringify(COLUNAS)},"itens":[\n${linhas.join(',\n')}\n]}\n`
}

/** Texto do arquivo -> Map slug -> item. Linha estragada é pulada; arquivo estragado lança erro. */
export function lerArquivo(texto) {
  const dados = JSON.parse(texto)
  if (!Array.isArray(dados?.itens)) throw new Error('formato inesperado: falta a lista "itens"')
  const itens = new Map()
  for (const linha of dados.itens) {
    if (!Array.isArray(linha)) continue
    const i = Object.fromEntries(COLUNAS.map((c, n) => [c, linha[n] ?? null]))
    if (typeof i.slug !== 'string' || typeof i.nome !== 'string' || typeof i.lidoEm !== 'string') continue
    itens.set(i.slug, { ...i, estoque: i.estoque === 1, porKg: i.porKg === 1 })
  }
  return itens
}

/**
 * Itens no formato do catálogo dos outros mercados. Só entra o que está em estoque e tem preço.
 * `vencido` marca a leitura com mais de 3 dias: serve pra reconhecer o produto, mas o preço não entra.
 * Sem foto (a loja quase não publica) e sem código de barras. Por kg vai como semEan: só as carnes usam.
 */
export function itensDoCatalogo(itens, agora) {
  return [...itens.values()]
    .filter((i) => i.estoque && i.preco > 0)
    .map((i) => ({
      ean: `mft-${i.slug}`,
      nome: i.nome,
      marca: i.marca,
      preco: i.preco,
      disponivel: true,
      medida: i.porKg ? 'kg' : 'un',
      ...(i.porKg && { semEan: true }),
      caminho: `${DE_ACOUGUE.has(i.categoria) ? '/Açougue' : ''}/${i.categoria ?? ''}/`,
      link: linkDoSlug(i.slug),
      imagem: null,
      lidoEm: i.lidoEm,
      vencido: arquivoVencido(i.lidoEm, agora),
    }))
}

/**
 * Casa o Muffatão com a base dos outros JÁ PRONTA, sem mexer em nada dela, com o mesmo matcher do site.
 * produtos: [{ id, nome, marca, tamanho }]; sobras: itens que ficaram sozinhos nos outros mercados;
 * muffatao: [{ ean, nome, marca, medida, tamanho }].
 * Devolve noProduto [{ id, ean }] (produto que ganha o Muffatão) e novos (grupos que viram produto).
 */
export function casarMuffatao({ produtos, sobras, muffatao }) {
  const daBase = produtos.map((p) => ({ ...p, mercado: 'base', ean: p.id }))
  const meus = muffatao.map((m) => ({ ...m, mercado: 'muffatao' }))
  const noProduto = casarOrfaos([...daBase, ...meus]).map((grupo) => ({
    id: grupo.find((i) => i.mercado === 'base').ean,
    ean: grupo.find((i) => i.mercado === 'muffatao').ean,
  }))
  // quem parece com produto que já existe (empate, ou perdeu pra outro item) não vira produto novo: seria duplicata
  const parecidos = comCandidato(meus, daBase)
  const novos = casarOrfaos([...meus.filter((m) => !parecidos.has(m.ean)), ...sobras]).filter((grupo) =>
    grupo.some((i) => i.mercado === 'muffatao'),
  )
  return { noProduto, novos }
}

/** Ordem de leitura do dia: os comparados (mais antigos primeiro) e 1/7 do resto, com os novos na frente. */
export function planejar(itens, sitemap, comparados) {
  const idade = (slug) => itens.get(slug)?.lidoEm ?? ''
  const porIdade = (a, b) => (idade(a) < idade(b) ? -1 : idade(a) > idade(b) ? 1 : 0)
  const doDia = sitemap.filter((s) => comparados.has(linkDoSlug(s))).sort(porIdade)
  const resto = sitemap.filter((s) => !comparados.has(linkDoSlug(s))).sort(porIdade)
  return { comparados: doDia, fatia: resto.slice(0, Math.ceil(resto.length / DIAS_DA_VOLTA)) }
}

/**
 * Guarda: entre os itens relidos hoje que estavam à venda (com leitura ainda na validade), mais de 30%
 * fora é sintoma de site quebrado. Compara só o relido, pra fatia semanal não disparar em falso.
 * Passados os 3 dias a leitura antiga deixa de contar e a nova é aceita.
 */
export function quedaSuspeita(antes, depois, relidos, agora) {
  const aVenda = relidos.filter((slug) => {
    const i = antes.get(slug)
    return i?.estoque && i.preco > 0 && !arquivoVencido(i.lidoEm, agora, VALIDADE_DIAS)
  })
  const continuam = aVenda.filter((slug) => depois.get(slug)?.estoque && depois.get(slug).preco > 0)
  if (aVenda.length < MINIMO_PARA_A_GUARDA || continuam.length >= aVenda.length * QUEDA_MAXIMA) return null
  return `só ${continuam.length} de ${aVenda.length} itens relidos continuam à venda`
}

const telaDeBloqueio = (cabecalhos, corpo) => {
  const inicio = corpo.slice(0, 3000).toLowerCase()
  return (
    cabecalhos.get('cf-mitigated') !== null ||
    inicio.includes('<title>just a moment') ||
    inicio.includes('<title>attention required') ||
    (inicio.includes('<title>') && inicio.split('</title>')[0].includes('captcha'))
  )
}

/** Uma leitura por vez, 2 s entre elas. 429, 5xx e queda de rede: espera 5, 15 e 45 s. */
export function leitor({ buscar = fetch, esperar = (ms) => new Promise((ok) => setTimeout(ok, ms)) } = {}) {
  return async function baixar(url) {
    for (const espera of [...ESPERAS_429, null]) {
      await esperar(PAUSA_MS)
      let status = null
      let corpo = ''
      try {
        const resposta = await buscar(url, {
          headers: { 'User-Agent': USER_AGENT, Accept: 'text/plain, text/markdown, application/xml' },
          signal: AbortSignal.timeout(30000),
        })
        status = resposta.status
        corpo = await resposta.text()
        if ([401, 402, 403, 406, 451].includes(status) || telaDeBloqueio(resposta.headers, corpo)) {
          throw new Bloqueado(`a loja recusou: HTTP ${status} em ${url}`)
        }
      } catch (erro) {
        if (erro instanceof Bloqueado) throw erro
        status = null
        corpo = erro.name
      }
      if (status === 404 || status === 410) throw new Sumiu(`HTTP ${status}`)
      if (status !== null && status < 400) return corpo
      if (status !== null && status !== 429 && status < 500) throw new Error(`HTTP ${status} em ${url}`)
      if (espera === null) {
        if (status === 429) throw new Bloqueado(`a loja recusou: HTTP 429 persistiu em ${url}`)
        throw new Error(`${status ? `HTTP ${status}` : corpo} persistiu em ${url}`)
      }
      await esperar(espera)
    }
  }
}

const iso = (data) => data.toISOString().replace(/\.\d+Z$/, 'Z')

/**
 * Uma leitura diária. Devolve { itens, resumo }: `itens` é null quando nada deve ser gravado
 * (bloqueio, 5 erros seguidos, sitemap ou estoque encolhendo demais): a última leitura boa fica.
 */
export async function lerLoja({ anteriores, comparados, baixar = leitor(), agora = () => new Date(), prazoMs = Infinity }) {
  const inicio = agora()
  const resumo = {
    inicio: iso(inicio), fim: null, planejados: 0, comparados: 0, lidos: 0, emEstoque: 0, sumiram: 0,
    erros: 0, suspeitos: 0, precosMudaram: 0, bloqueio: null, parada: null, gravado: false,
  }
  const itens = new Map(anteriores)
  const fechar = (motivo) => {
    resumo.fim = iso(agora())
    resumo.parada = motivo ?? resumo.parada
    resumo.gravado = !motivo
    return { itens: motivo ? null : itens, resumo }
  }
  try {
    const sitemap = slugsDoSitemap(await baixar(`${LOJA}/sitemap.xml`))
    if (sitemap.length < anteriores.size * QUEDA_MAXIMA) return fechar(`sitemap encolheu: ${sitemap.length} de ${anteriores.size}`)
    const noSitemap = new Set(sitemap)
    for (const slug of itens.keys()) if (!noSitemap.has(slug)) itens.delete(slug)

    const plano = planejar(anteriores, sitemap, comparados)
    const fila = [...plano.comparados, ...plano.fatia]
    resumo.planejados = fila.length
    resumo.comparados = plano.comparados.length

    const relidos = []
    let seguidos = 0
    for (const slug of fila) {
      // o que ficou pra trás é o mais novo: entra primeiro amanhã
      if (agora() - inicio > prazoMs) {
        resumo.parada = 'tempo do dia esgotado'
        break
      }
      try {
        const md = await baixar(`${LOJA_MD}/p/${caminhoDoSlug(slug)}.md`)
        if (!md.startsWith('---')) {
          if (md.slice(0, 5000).toLowerCase().includes('não encontrad')) throw new Sumiu('não encontrado')
          throw new Error(`${slug}: a resposta não é o markdown esperado`)
        }
        const { suspeito, ...lido } = itemDoMarkdown(md)
        if (!lido.nome) throw new Error(`${slug}: página sem nome`)
        const antes = anteriores.get(slug)
        if (antes?.preco > 0 && lido.preco > 0 && antes.preco !== lido.preco) resumo.precosMudaram++
        itens.set(slug, { slug, ...lido, lidoEm: iso(agora()) })
        resumo.lidos++
        if (suspeito) resumo.suspeitos++
        if (lido.estoque && lido.preco > 0) resumo.emEstoque++
        relidos.push(slug)
        seguidos = 0
      } catch (erro) {
        if (erro instanceof Bloqueado) throw erro
        if (erro instanceof Sumiu) {
          itens.delete(slug)
          resumo.sumiram++
          relidos.push(slug)
          seguidos = 0
          continue
        }
        resumo.erros++
        console.warn(`  aviso: ${erro.message}`)
        if (++seguidos >= ERROS_SEGUIDOS) return fechar(`${seguidos} erros seguidos; último: ${erro.message}`)
      }
    }
    const queda = quedaSuspeita(anteriores, itens, relidos, agora())
    return fechar(queda)
  } catch (erro) {
    if (erro instanceof Bloqueado) resumo.bloqueio = erro.message
    return fechar(erro.message)
  }
}
