import { lerGenerico } from '../generico'
import type { Tipo } from '../taxonomia'
import { lerAtributos } from './atributos'
import { normalizarTexto, tokensDe, type BaseMavi, type ProdutoIndexado } from './base'
import { singularizar } from './singularizar'
import type { ItemPedido, LinhaMavi } from './contratos'
import { parsearItem } from './item-parser'
import { resolverItemMatching } from './matching'
import { acharCanonico } from './produtos-canonicos'
import { aplicarSinonimos } from './vocabulario'

// Pedido genérico ("leite") entra com escolha automática; aqui saem os tipos que
// existem de fato na base, para a pessoa saber o que dá para especificar.

const MAXIMO_DE_TIPOS = 4
/** Com menos que isso vindo da taxonomia, o nome dos produtos completa. */
const TIPOS_SUFICIENTES = 3
/** Palavra que aparece em poucos nomes é acaso ou marca, não tipo de produto. */
const PRODUTOS_POR_DESCRITOR = 3
const PALAVRA_MINIMA = 4
/** "Iogurte Parcialmente Desnatado", "Molho para Salada": ligam o nome, não dizem o tipo. */
const PALAVRAS_DE_LIGACAO = new Set(['para', 'parcialmente', 'sabor', 'tipo'])

export interface TiposDoGenerico {
  /** 'dataset' são os tipos comuns do produto, sem promessa de que o Mercavel tenha. */
  origem: 'catalogo' | 'dataset'
  /** Como a pessoa pediu: é por este nome que ela troca o item. */
  pedido: string
  nome: string
  tipos: string[]
}

const palavrasDe = (texto: string): string[] => tokensDe(texto).map(singularizar)

const comecaCom = (palavras: string[], inicio: string[]): boolean =>
  inicio.every((palavra, indice) => palavras[indice] === palavra)

const temOferta = (base: BaseMavi, { produto }: ProdutoIndexado): boolean =>
  (base.ofertasPorProduto.get(produto.id) ?? []).length > 0

function tipoDoProduto(base: BaseMavi, produtoId: string): Tipo | null {
  return lerGenerico(produtoId)?.tipo ?? base.indexadoPorId.get(produtoId)?.tipo ?? null
}

/** "Leite integral" e "Leite desnatado" são irmãos; "Leite fermentado" é outro produto. */
function tiposIrmaos(base: BaseMavi, escolhido: Tipo, palavras: string[]): string[] {
  const temAtributo = (tipo: Tipo): boolean => lerAtributos(normalizarTexto(tipo.nome)).restricoes.length > 0
  const irmaos = [...base.produtosPorTipo.values()]
    .filter((produtos) => produtos.some((indexado) => temOferta(base, indexado)))
    .map(([{ tipo }]) => tipo)
    .filter(
      (tipo) =>
        tipo.categoriaId === escolhido.categoriaId &&
        comecaCom(palavrasDe(tipo.nome), palavras) &&
        (!temAtributo(escolhido) || temAtributo(tipo)),
    )
    .sort((a, b) => Number(b.id === escolhido.id) - Number(a.id === escolhido.id))
  return irmaos
    .map((tipo) => tipo.nome.split(' ').slice(palavras.length).join(' ').toLowerCase())
    .filter((resto) => resto !== '' && !resto.startsWith('e '))
}

function daFamilia(base: BaseMavi, escolhido: Tipo, palavras: string[]): ProdutoIndexado[] {
  return base.indexados.filter(
    (indexado) =>
      indexado.tipo.categoriaId === escolhido.categoriaId &&
      (indexado.tipo.id === escolhido.id ||
        palavras.every((palavra) => palavrasDe(indexado.tipo.nome).includes(palavra))) &&
      comecaCom(palavrasDe(indexado.produto.name), palavras) &&
      temOferta(base, indexado),
  )
}

/** "Queijo Parmesão Faixa Azul" diz "parmesão": a palavra logo depois do nome, se não for marca. */
function descritoresDosNomes(base: BaseMavi, familia: ProdutoIndexado[], palavras: string[]): string[] {
  const marcas = new Set(base.indexados.map((indexado) => indexado.marcaNormalizada))
  const contagem = new Map<string, { grafia: string; vezes: number }>()
  for (const { produto, marcaNormalizada } of familia) {
    const palavra = (produto.name.split(/[\s,/]+/)[palavras.length] ?? '').toLowerCase()
    const chave = normalizarTexto(palavra)
    if (chave.length < PALAVRA_MINIMA || /\d/.test(chave) || PALAVRAS_DE_LIGACAO.has(chave)) continue
    if (marcas.has(chave) || marcaNormalizada.split(' ').includes(chave)) continue
    const atual = contagem.get(chave) ?? { grafia: palavra, vezes: 0 }
    // O catálogo mistura "Parmesao" e "Parmesão"; a grafia com acento é a certa.
    const grafia = atual.grafia === chave ? palavra : atual.grafia
    contagem.set(chave, { grafia, vezes: atual.vezes + 1 })
  }
  return [...contagem.values()]
    .filter(({ vezes }) => vezes >= PRODUTOS_POR_DESCRITOR)
    .sort((a, b) => b.vezes - a.vezes)
    .map(({ grafia }) => grafia)
}

function nomeComAcento(familia: ProdutoIndexado[], palavras: string[]): string {
  const nomes = familia.map(({ produto }) =>
    produto.name.split(/\s+/).slice(0, palavras.length).join(' ').toLowerCase(),
  )
  return nomes.find((nome) => nome !== normalizarTexto(nome)) ?? palavras.join(' ')
}

/** "Arroz especial" é nome de grupo do site, não pedido que a Mavi reconheça: não se oferece. */
function pedidoResolve(base: BaseMavi, pedido: string): boolean {
  const item = parsearItem(pedido)
  return item !== null && resolverItemMatching(base, item).estado.tipo === 'resolvido'
}

/** Tipos do catálogo; sem eles, os do dataset canônico. */
export function tiposDisponiveis(base: BaseMavi, { pedido, estado }: LinhaMavi): TiposDoGenerico | null {
  if (pedido.marca || pedido.restricoes.length > 0) return null
  if (estado.tipo === 'sem_preco') return tiposDoDataset(pedido)
  if (estado.tipo !== 'resolvido' || !estado.padraoEscolhido) return null
  return tiposDoCatalogo(base, pedido, estado.produtoId) ?? tiposDoDataset(pedido)
}

function tiposDoDataset({ termo, textoOriginal }: ItemPedido): TiposDoGenerico | null {
  const canonico = acharCanonico(termo, textoOriginal)
  if (!canonico || canonico.variante || canonico.produto.tipos.length < 2) return null
  const nome = canonico.produto.nome.toLowerCase()
  return { origem: 'dataset', pedido: nome, nome, tipos: canonico.produto.tipos.slice(0, MAXIMO_DE_TIPOS) }
}

function tiposDoCatalogo(base: BaseMavi, pedido: ItemPedido, produtoId: string): TiposDoGenerico | null {
  const escolhido = tipoDoProduto(base, produtoId)
  const palavras = palavrasDe(aplicarSinonimos(pedido.termo))
  if (!escolhido || palavras.length === 0) return null

  const familia = daFamilia(base, escolhido, palavras)
  if (familia.length === 0) return null
  const irmaos = tiposIrmaos(base, escolhido, palavras)
  const extras = irmaos.length < TIPOS_SUFICIENTES ? descritoresDosNomes(base, familia, palavras) : []
  const nome = nomeComAcento(familia, palavras)
  const tipos = [...new Set([...irmaos, ...extras])]
    .filter((tipo) => pedidoResolve(base, `${nome} ${tipo}`))
    .slice(0, MAXIMO_DE_TIPOS)
  if (tipos.length < 2) return null

  const comoPediu = normalizarTexto(nome) === pedido.termo ? nome : pedido.termo
  return { origem: 'catalogo', pedido: comoPediu, nome, tipos }
}
