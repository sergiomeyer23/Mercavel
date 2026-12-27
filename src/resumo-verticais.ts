// Números do Bombavel (postos) e do Medivel (farmácias) para as telas Categorias, Mercados e Economia (`/dashboard`).
// Tudo é calculado no build, no servidor (src/servidor-verticais.ts): o navegador recebe só o resumo pronto,
// nunca as bases (a de farmácia tem 74 mil preços).
import { chaveDoPosto, precosAtuais, ultimaAtualizacao as ultimaDosPostos, unidadeDoCombustivel } from './postos'
import type { Posto } from './postos'
import { CATEGORIAS_FARMACIA, categoriaDoProduto } from './categorias-farmacia'
import type { PrecoFarmacia } from './farmacia'

const centavos = (v: number) => Math.round(v * 100) / 100

function maisRecente(datas: string[]): string | null {
  let maior = 0
  for (const d of datas) {
    const t = Date.parse(d)
    if (!Number.isNaN(t) && t > maior) maior = t
  }
  return maior ? new Date(maior).toISOString().slice(0, 10) : null
}

// ---------------------------------------------------------------- combustível

export interface ResumoCombustivel {
  combustivel: string
  unidade: string
  menor: number
  media: number
  maior: number
  /** quantos postos têm preço vigente desse combustível */
  postos: number
  /** posto do menor preço */
  postoMenor: string
}

export interface PostoMonitorado {
  nome: string
  bandeira: string
  endereco: string
  bairro: string
  combustiveis: number
  ultimaColeta: string | null
}

export interface ResumoPostos {
  totalPostos: number
  precosVigentes: number
  ultimaColeta: string | null
  combustiveis: ResumoCombustivel[]
  postos: PostoMonitorado[]
}

export function resumirPostos(postos: Posto[]): ResumoPostos {
  const vigentes = precosAtuais(postos)
  const porCombustivel = new Map<string, Posto[]>()
  const porPosto = new Map<string, Posto[]>()
  for (const p of vigentes) {
    porCombustivel.set(p.combustivel, [...(porCombustivel.get(p.combustivel) ?? []), p])
    const chave = chaveDoPosto(p)
    porPosto.set(chave, [...(porPosto.get(chave) ?? []), p])
  }
  const combustiveis: ResumoCombustivel[] = [...porCombustivel.entries()]
    .map(([combustivel, lista]) => {
      const ordenados = [...lista].sort((a, b) => a.preco - b.preco)
      const soma = lista.reduce((t, p) => t + p.preco, 0)
      return {
        combustivel,
        unidade: unidadeDoCombustivel(combustivel),
        menor: ordenados[0].preco,
        media: centavos(soma / lista.length),
        maior: ordenados[ordenados.length - 1].preco,
        postos: lista.length,
        postoMenor: ordenados[0].nome,
      }
    })
    .sort((a, b) => a.combustivel.localeCompare(b.combustivel, 'pt-BR'))
  const lista: PostoMonitorado[] = [...porPosto.values()]
    .map((linhas) => ({
      nome: linhas[0].nome,
      bandeira: linhas[0].bandeira,
      endereco: linhas[0].endereco,
      bairro: linhas[0].bairro ?? '',
      combustiveis: new Set(linhas.map((l) => l.combustivel)).size,
      ultimaColeta: maisRecente(linhas.map((l) => l.dataColeta)),
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  return {
    totalPostos: lista.length,
    precosVigentes: vigentes.length,
    ultimaColeta: ultimaDosPostos(postos),
    combustiveis,
    postos: lista,
  }
}

// ------------------------------------------------------------------- farmácia

export interface FarmaciaMonitorada {
  farmacia: string
  precos: number
  produtos: number
  ultimaColeta: string | null
}

export interface CategoriaDeFarmacia {
  id: string
  nome: string
  descricao: string
  /** produtos diferentes da categoria */
  produtos: number
}

export interface DiferencaEntreFarmacias {
  nome: string
  ean: string
  barata: { farmacia: string; preco: number }
  cara: { farmacia: string; preco: number }
  diferenca: number
}

export interface ResumoFarmacias {
  precos: number
  /** produtos diferentes (pelo código de barras; sem código, pelo nome) */
  produtos: number
  /** produtos com preço em mais de uma farmácia (dá pra comparar) */
  emMaisDeUma: number
  ultimaColeta: string | null
  farmacias: FarmaciaMonitorada[]
  /** as categorias que têm produtos, da maior para a menor ('Outros' sempre por último) */
  categorias: CategoriaDeFarmacia[]
  maiorDiferenca: DiferencaEntreFarmacias | null
}

const chaveDoProduto = (p: PrecoFarmacia) => (p.ean ? `ean:${p.ean}` : `nome:${p.nome.toLowerCase()}`)

function contarCategorias(categoriaDoItem: Map<string, string>): CategoriaDeFarmacia[] {
  const contagem = new Map<string, number>()
  for (const id of categoriaDoItem.values()) contagem.set(id, (contagem.get(id) ?? 0) + 1)
  return CATEGORIAS_FARMACIA.filter((c) => contagem.has(c.id))
    .map((c) => ({ ...c, produtos: contagem.get(c.id) ?? 0 }))
    .sort((a, b) => (a.id === 'outros' ? 1 : b.id === 'outros' ? -1 : b.produtos - a.produtos))
}

export function resumirFarmacias(precos: PrecoFarmacia[]): ResumoFarmacias {
  const porFarmacia = new Map<string, PrecoFarmacia[]>()
  // por produto: menor preço de cada farmácia
  const porProduto = new Map<string, { nome: string; ean: string; lojas: Map<string, number> }>()
  const categoriaDoItem = new Map<string, string>()
  for (const p of precos) {
    porFarmacia.set(p.farmacia, [...(porFarmacia.get(p.farmacia) ?? []), p])
    const chave = chaveDoProduto(p)
    const item = porProduto.get(chave) ?? { nome: p.nome, ean: p.ean, lojas: new Map<string, number>() }
    const atual = item.lojas.get(p.farmacia)
    if (atual === undefined || p.preco < atual) item.lojas.set(p.farmacia, p.preco)
    porProduto.set(chave, item)
    if (!categoriaDoItem.has(chave)) categoriaDoItem.set(chave, categoriaDoProduto(p.nome, p.marca))
  }

  let maior: DiferencaEntreFarmacias | null = null
  let emMaisDeUma = 0
  for (const item of porProduto.values()) {
    if (item.lojas.size < 2) continue
    emMaisDeUma += 1
    const lojas = [...item.lojas.entries()].sort((a, b) => a[1] - b[1])
    const [baratoNome, baratoPreco] = lojas[0]
    const [caroNome, caroPreco] = lojas[lojas.length - 1]
    const dif = centavos(caroPreco - baratoPreco)
    if (!maior || dif > maior.diferenca) {
      maior = {
        nome: item.nome,
        ean: item.ean,
        barata: { farmacia: baratoNome, preco: baratoPreco },
        cara: { farmacia: caroNome, preco: caroPreco },
        diferenca: dif,
      }
    }
  }

  return {
    precos: precos.length,
    produtos: porProduto.size,
    emMaisDeUma,
    ultimaColeta: maisRecente(precos.map((p) => p.dataColeta)),
    farmacias: [...porFarmacia.entries()]
      .map(([farmacia, linhas]) => ({
        farmacia,
        precos: linhas.length,
        produtos: new Set(linhas.map(chaveDoProduto)).size,
        ultimaColeta: maisRecente(linhas.map((l) => l.dataColeta)),
      }))
      .sort((a, b) => b.precos - a.precos),
    categorias: contarCategorias(categoriaDoItem),
    maiorDiferenca: maior,
  }
}
