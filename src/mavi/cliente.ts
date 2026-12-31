import type { ItemCesta } from '../context/BasketContext'
import type { ItemListaGenerica, SetorMercadoId, UnidadeItem } from '../gondola/tipos'
import type { CategoriaCanonica, EstadoMavi, ExpressaoMavi, LinhaCard } from './contratos'

// Ajudantes só do cliente (Fase 2). Nada aqui calcula preço: formata o que o
// servidor respondeu, guarda o estado estruturado e espelha na cesta os itens
// já resolvidos. Preço, total e ranking continuam vindo do endpoint.

export const CHAVE_ESTADO_MAVI = 'mavi-estado-v1'
export const CHAVE_SESSAO_MAVI = 'mavi-sessao-v1'
export const CHAVE_ESPELHO_MAVI = 'mavi-espelho-cesta-v1'

export const IMAGEM_EXPRESSAO: Record<ExpressaoMavi, string> = {
  'lista-montada': '/mavi/lista-montada.svg',
  pensando: '/mavi/pensando.svg',
  'qual-voce-quer': '/mavi/qual-voce-quer.svg',
  'achou-economia': '/mavi/achou-economia.svg',
  'lista-vazia': '/mavi/lista-vazia.svg',
  'modo-manual': '/mavi/modo-manual.svg',
}

export function formatarCentavos(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

export function formatarDataColeta(iso: string | null): string {
  if (!iso) return 'sem data'
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return 'sem data'
  return data.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
}

export function rotuloQuantidade(quantidade: number, unidade: string): string {
  const numero = quantidade.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
  return unidade === 'un' ? `${numero} un` : `${numero} ${unidade}`
}

// Leitura defensiva do estado guardado: qualquer coisa fora do formato volta
// null e a Mavi começa do zero, em vez de quebrar a home.
export function lerEstadoGuardado(texto: string | null): EstadoMavi | null {
  if (!texto) return null
  try {
    const dados = JSON.parse(texto) as Partial<EstadoMavi>
    if (dados.versao !== 1 || !Array.isArray(dados.linhas)) return null
    if (typeof dados.revisao !== 'number' || typeof dados.atualizadoEm !== 'string') return null
    const linhasValidas = dados.linhas.every(
      (linha) =>
        linha &&
        typeof linha === 'object' &&
        typeof linha.pedido?.linhaId === 'string' &&
        typeof linha.pedido?.termo === 'string' &&
        typeof linha.estado?.tipo === 'string',
    )
    if (!linhasValidas) return null
    return {
      versao: 1,
      revisao: dados.revisao,
      versaoBase: typeof dados.versaoBase === 'string' ? dados.versaoBase : null,
      linhas: dados.linhas,
      preferencias: {
        mercadosClube: Array.isArray(dados.preferencias?.mercadosClube)
          ? dados.preferencias.mercadosClube.filter((m): m is string => typeof m === 'string')
          : [],
      },
      atualizadoEm: dados.atualizadoEm,
    }
  } catch {
    return null
  }
}

// Só entra na cesta de comparação o que a cesta sabe somar: produto resolvido,
// quantidade inteira de pacotes. Ambíguo, não encontrado e por kg ficam
// visíveis na lista da Mavi, fora do total de pacotes.
export function itensParaCesta(estado: EstadoMavi): ItemCesta[] {
  const porProduto = new Map<string, number>()
  for (const linha of estado.linhas) {
    if (linha.estado.tipo !== 'resolvido') continue
    if (linha.pedido.unidadeCompra !== 'un') continue
    const qtd = Math.floor(linha.pedido.quantidadeCompra)
    if (qtd < 1) continue
    porProduto.set(linha.estado.produtoId, (porProduto.get(linha.estado.produtoId) ?? 0) + qtd)
  }
  return [...porProduto].map(([productId, qtd]) => ({ productId, qtd: Math.min(qtd, 999) }))
}

// Espelho sem apagar o que a pessoa montou na mão: sai da cesta só o que a
// Mavi tinha colocado antes; o resto fica. Item que está nos dois lados fica
// com a quantidade da Mavi, que é a lista que ela está editando agora.
export function sincronizarCesta(
  cestaAtual: ItemCesta[],
  espelhoAnterior: ItemCesta[],
  espelhoNovo: ItemCesta[],
): ItemCesta[] {
  const idsAnteriores = new Set(espelhoAnterior.map((i) => i.productId))
  const idsNovos = new Set(espelhoNovo.map((i) => i.productId))
  const manuais = cestaAtual.filter((i) => !idsAnteriores.has(i.productId) && !idsNovos.has(i.productId))
  return [...manuais, ...espelhoNovo]
}

// A lista que a Mavi monta é a lista de compras do cliente no Mercavel
// (gôndola), sem preço: nome, quantidade, unidade e produto resolvido.
// Preço só entra depois, na comparação pedida pela pessoa.
const UNIDADE_LISTA: Record<string, UnidadeItem> = {
  un: 'un',
  kg: 'kg',
  l: 'L',
  duzia: 'dz',
  fardo: 'fardo',
  caixa: 'cx',
  pacote: 'pct',
  bandeja: 'un',
}

function setorDoNome(nome: string): SetorMercadoId {
  const texto = nome
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
  if (/\b(picanha|carne|frango|peixe|linguica|presunto|queijo|mussarela)\b/.test(texto)) return 'acougue'
  if (/\b(banana|tomate|cebola|batata|alface|maca|laranja|limao|cenoura)\b/.test(texto)) return 'hortifruti'
  if (/\b(pao|bolo|biscoito|bolacha)\b/.test(texto)) return 'padaria'
  if (/\b(leite|iogurte|manteiga|requeijao|creme de leite)\b/.test(texto)) return 'frios'
  if (/\b(cerveja|refrigerante|suco|agua|vinho|energetico)\b/.test(texto)) return 'bebidas'
  if (/\b(detergente|sabao|amaciante|desinfetante|agua sanitaria|esponja)\b/.test(texto)) return 'limpeza'
  if (/\b(shampoo|sabonete|fralda|papel higienico|creme dental|desodorante)\b/.test(texto)) return 'higiene'
  if (/\b(racao|pet)\b/.test(texto)) return 'pet'
  return 'mercearia'
}

const SETOR_DA_CATEGORIA: Record<CategoriaCanonica, SetorMercadoId> = {
  hortifruti: 'hortifruti',
  acougue: 'acougue',
  peixaria: 'acougue',
  frios: 'frios',
  mercearia: 'mercearia',
  padaria: 'padaria',
  congelados: 'mercearia',
  bebidas: 'bebidas',
  limpeza: 'limpeza',
  higiene: 'higiene',
  pet: 'pet',
  utilidades: 'geral',
}

export function itensParaListaCompras(linhas: LinhaCard[]): ItemListaGenerica[] {
  return linhas.map((linha) => {
    const nome = linha.rotulo
      .replace(/\s*\((mais barato de cada mercado|o mais barato[^)]*)\)\s*/i, ' ')
      .trim()
    return {
      id: `mavi-${linha.linhaId}`.slice(0, 80),
      nome: nome.slice(0, 120),
      quantidade: Math.min(Math.max(linha.quantidadeCompra, 0.01), 999),
      unidade: UNIDADE_LISTA[linha.unidadeCompra] ?? 'un',
      setor: linha.categoria ? SETOR_DA_CATEGORIA[linha.categoria] : setorDoNome(nome),
      pego: false,
      precoGondola: null,
      modoPreco: 'unitario',
      ...(linha.produtoId ? { produtoId: linha.produtoId.slice(0, 120) } : {}),
    }
  })
}
