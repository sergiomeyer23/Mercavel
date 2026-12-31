import { produtosDoGenerico } from '../generico'
import { classificar } from '../taxonomia'
import type { Product } from '../types'
import { normalizarTexto, ofertasDoProduto, produtoDaBase } from './base'
import type { BaseMavi, ProdutoIndexado } from './base'
import type { EstadoItemMavi, EstadoMavi, ItemPedido, LinhaMavi } from './contratos'
import { resolverItem } from './ferramentas'
import { acharCanonico, chaveCanonica, contemPalavras } from './produtos-canonicos'
import type { CanonicoAchado, ProdutoCanonico } from './produtos-canonicos'
import { TIPO_DOS_FRESCOS } from './vocabulario'

// Junta os dois universos: o catálogo diz quem tem preço, o dataset canônico diz
// o que é produto. Produto real sem casado fica 'sem_preco', nunca barrado.

const TIPOS_DE_HORTIFRUTI = new Set([TIPO_DOS_FRESCOS, 'legumes-congelados'])
const INDUSTRIALIZADO =
  /\b(em calda|conserva|cristalizad|desidratad|granulad|passas?\b|pelad|sec[oa]s?\b|em po\b|palha\b|chips|palito|smiles|pure\b|frit[oa]|empanad|temperad|cozid|desfiad|fatiad|defumad|sabor|racao|molho|pate\b|sem gluten|parmegiana|suco|polpa|azeite)/
/** "Coentro Beija Flor 15g" e "Alho Poró 15g" são o tempero seco, que o nome não diz. */
const SACHE_DE_TEMPERO_EM_GRAMAS = 50
const ANIMAIS_DO_CORTE = new Set(['boi', 'porco', 'frango'])

const ehSacheDeTempero = ({ quantity, quantityUnit }: Product): boolean =>
  quantityUnit.toLowerCase() === 'g' && quantity <= SACHE_DE_TEMPERO_EM_GRAMAS

/** "Iogurte Maçã" tem maçã no título e não é maçã; "Mandioca Congelada" é mandioca. */
function produtoEhInNatura(produto: Product, { nome, sinonimos, categoria }: ProdutoCanonico): boolean {
  if (INDUSTRIALIZADO.test(normalizarTexto(produto.name)) || ehSacheDeTempero(produto)) return false
  const chave = chaveCanonica(produto.name)
  // "Filé de Tilápia": em carne e peixe o corte vem antes do nome.
  if (categoria !== 'hortifruti') return contemPalavras(chave, chaveCanonica(nome))
  const doHortifruti =
    produto.categoryId === 'cat-hortifruti' || TIPOS_DE_HORTIFRUTI.has(classificar(produto).id)
  return doHortifruti && [nome, ...sinonimos].some((n) => `${chave} `.startsWith(`${chaveCanonica(n)} `))
}

/** O genérico junta o tipo inteiro: só serve se tudo o que ele junta for o próprio fresco. */
function casadoEhInNatura(base: BaseMavi, produtoId: string, canonico: ProdutoCanonico): boolean {
  const produto = base.produtoPorId.get(produtoId)
  const produtos = produto ? [produto] : produtosDoGenerico(produtoId, base.produtos)
  return produtos.length > 0 && produtos.every((p) => produtoEhInNatura(p, canonico))
}

/**
 * O matching barra fresco por palavra ("alho") mesmo quando há o de verdade
 * ("Alho Kiforte 200g"). Com tipo ou peso pedido o pacote não garante o que a
 * pessoa quer, e o item fica sem preço.
 */
function acharInNatura(base: BaseMavi, pedido: ItemPedido, achado: CanonicoAchado): string | null {
  const { produto: canonico, variante } = achado
  // Carne em pacote com o corte no nome costuma ser prato pronto; a fresca é do balcão.
  if (!canonico.fresco || canonico.categoria === 'acougue') return null
  if (variante || pedido.unidadeCompra !== 'un' || pedido.tamanhoEmbalagem) return null
  const precoPorMedida = ({ produto, tamanho }: ProdutoIndexado): number =>
    ofertasDoProduto(base, produto.id)[0].price / (tamanho ? parseFloat(tamanho) : 1)
  const [melhor] = base.indexados
    .filter(
      ({ produto }) => produtoEhInNatura(produto, canonico) && ofertasDoProduto(base, produto.id).length,
    )
    .sort((a, b) => precoPorMedida(a) - precoPorMedida(b))
  return melhor?.produto.id ?? null
}

/** O corte é achado por trecho de palavra: "coxao duro" casava com "coxa" de frango. */
function corteEhDoCanonico(corteId: string | null, { nome, sinonimos }: ProdutoCanonico): boolean {
  const doCorte = chaveCanonica(corteId ?? '')
    .split(' ')
    .filter((palavra) => !ANIMAIS_DO_CORTE.has(palavra))
  const doCanonico = chaveCanonica([nome, ...sinonimos].join(' '))
  return doCorte.some((palavra) => contemPalavras(doCanonico, palavra))
}

function catalogoAtende(base: BaseMavi, estado: EstadoItemMavi, canonico: ProdutoCanonico): boolean {
  if (estado.tipo === 'nao_encontrado') return false
  if (!canonico.fresco) return true
  if (estado.tipo === 'resolvido') return casadoEhInNatura(base, estado.produtoId, canonico)
  return estado.tipo !== 'por_kg' || corteEhDoCanonico(estado.corteId, canonico)
}

/** Fresco se compra por peso: "1 kg de maçã" é 1 kg, não 1 pacote de 1 kg. Mesma regra dos cortes. */
function pedidoPorPeso(pedido: ItemPedido, { fresco }: ProdutoCanonico): ItemPedido {
  if (!fresco) return pedido
  const { quantidadeCompra, unidadeCompra, tamanhoEmbalagem: peso } = pedido
  if (unidadeCompra === 'g') {
    return { ...pedido, quantidadeCompra: quantidadeCompra / 1000, unidadeCompra: 'kg' }
  }
  if (unidadeCompra !== 'un' || !peso || (peso.unidade !== 'kg' && peso.unidade !== 'g')) return pedido
  const kg = quantidadeCompra * (peso.unidade === 'g' ? peso.valor / 1000 : peso.valor)
  return { ...pedido, quantidadeCompra: Math.min(kg, 999), unidadeCompra: 'kg', tamanhoEmbalagem: null }
}

/**
 * "chimia" não existe em título nenhum, mas geleia existe. O nome somado ao termo
 * vem antes: "espaguete" é "macarrão espaguete", não qualquer macarrão.
 */
function resolverPeloNome(base: BaseMavi, pedido: ItemPedido, achado: CanonicoAchado): LinhaMavi | null {
  const { produto, variante } = achado
  if (variante || produto.fresco) return null
  const nome = normalizarTexto(produto.nome)
  // Sem o nome no catálogo não há o que procurar: "carvão carvão" achava creme dental.
  const doNome = resolverItem(base, { ...pedido, termo: nome })
  if (doNome.estado.tipo !== 'resolvido') return null
  const composto = resolverItem(base, { ...pedido, termo: `${nome} ${pedido.termo}` })
  const { estado } = composto.estado.tipo === 'resolvido' ? composto : doNome
  // O termo falado fica na linha: é por ele que a pessoa vai tirar ou trocar o item.
  return { pedido, estado }
}

function resolverCanonico(base: BaseMavi, pedido: ItemPedido, achado: CanonicoAchado): LinhaMavi {
  const { produto, variante } = achado
  const doCatalogo = resolverItem(base, pedido)
  if (catalogoAtende(base, doCatalogo.estado, produto)) return doCatalogo
  const peloNome = resolverPeloNome(base, pedido, achado)
  if (peloNome) return peloNome

  const porPeso = pedidoPorPeso(pedido, produto)
  if (produto.fresco && produto.categoria === 'acougue') {
    // O balcão tem o preço do quilo: dizer "sem preço" seria falso. "Guisado" só
    // acha o corte pelo nome canônico, "carne moída".
    for (const termo of [pedido.termo, normalizarTexto(produto.nome)]) {
      const corte = resolverItem(base, { ...porPeso, termo, unidadeCompra: 'kg' })
      if (corte.estado.tipo === 'por_kg' && corteEhDoCanonico(corte.estado.corteId, produto)) return corte
    }
  }
  const inNatura = acharInNatura(base, pedido, achado)
  if (inNatura) {
    return {
      pedido,
      estado: { tipo: 'resolvido', produtoId: inNatura, generico: false, padraoEscolhido: true },
    }
  }
  return {
    pedido: porPeso,
    estado: { tipo: 'sem_preco', nome: produto.nome, variante, categoria: produto.categoria },
  }
}

/** Catálogo primeiro, dataset depois. Marca pedida e ausente continua "não encontrado": o genérico não a atende. */
export function resolverPedido(base: BaseMavi, pedido: ItemPedido): LinhaMavi {
  const canonico = pedido.marca ? null : acharCanonico(pedido.termo, pedido.textoOriginal)
  return canonico ? resolverCanonico(base, pedido, canonico) : resolverItem(base, pedido)
}

function revalidarLinha(base: BaseMavi, linha: LinhaMavi): LinhaMavi {
  if (linha.estado.tipo !== 'resolvido') return resolverPedido(base, linha.pedido)
  const { produtoId } = linha.estado
  if (produtoDaBase(base, produtoId) && ofertasDoProduto(base, produtoId).length > 0) return linha
  const refeita = resolverPedido(base, linha.pedido)
  const { estado } = refeita
  if (estado.tipo === 'resolvido' || estado.tipo === 'sem_preco') return refeita
  return {
    pedido: linha.pedido,
    estado: {
      tipo: 'nao_encontrado',
      motivo: 'saiu_da_base',
      opcoes: estado.tipo === 'por_kg' ? [] : estado.opcoes,
    },
  }
}

export function revalidarEstado(base: BaseMavi, estado: EstadoMavi): EstadoMavi {
  return {
    ...estado,
    linhas: estado.linhas.map((linha) => revalidarLinha(base, linha)),
    versaoBase: base.versao,
  }
}
