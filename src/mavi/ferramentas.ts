import { rotuloDoTamanho, tamanhoDe } from '../generico'
import { totaisPorMercado } from '../lista'
import type { Price } from '../types'
import {
  centavos,
  coletaAntiga,
  nomeMercado,
  normalizarTexto,
  ofertasDoProduto,
  produtoDaBase,
  tokensDe,
  type BaseMavi,
  type CorteBase,
} from './base'
import type {
  DiferencaCard,
  DivisaoCard,
  EstadoItemMavi,
  EstadoMavi,
  FaqId,
  ItemPedido,
  LinhaCard,
  LinhaMavi,
  OfertaCard,
  OfertaPorKgCard,
  OperacaoEditarLista,
  ProdutoCard,
  TotalMercadoCard,
} from './contratos'
import { opcaoDoProduto, resolverItemMatching } from './matching'
import { aplicarSinonimos } from './vocabulario'

// Ferramentas internas determinísticas. Nenhuma recebe texto livre do LLM e
// nenhuma devolve preço sem mercado, fonte e data de coleta.

export function ofertaCard(base: BaseMavi, preco: Price, agora = new Date()): OfertaCard {
  const origem = preco.origemId ? produtoDaBase(base, preco.origemId) : null
  const produto = origem ?? produtoDaBase(base, preco.productId)
  const tamanho = produto ? tamanhoDe(produto) : null
  return {
    produtoId: preco.productId,
    produtoNome: preco.marketProductName ?? produto?.name ?? preco.productId,
    marca: produto?.brand ?? '',
    tamanhoRotulo: tamanho ? rotuloDoTamanho(tamanho) : (produto?.unit ?? ''),
    mercadoId: preco.marketId,
    mercadoNome: nomeMercado(base, preco.marketId),
    precoCentavos: centavos(preco.price),
    precoClubeCentavos: preco.club ? centavos(preco.club.price) : null,
    clubeNome: preco.club?.name ?? null,
    fonte: preco.source,
    fonteUrl: preco.sourceUrl,
    coletadoEm: preco.collectedAt,
    coletaAntiga: coletaAntiga(preco.collectedAt, agora),
    disponivel: preco.availability === 'IN_STOCK',
  }
}

export function produtoCard(base: BaseMavi, produtoId: string): ProdutoCard | null {
  const produto = produtoDaBase(base, produtoId)
  if (!produto) return null
  const tamanho = tamanhoDe(produto)
  return {
    produtoId,
    nome: produto.name,
    marca: produto.brand,
    tamanhoRotulo: tamanho ? rotuloDoTamanho(tamanho) : produto.unit,
    generico: produtoId.startsWith('tipo~'),
  }
}

const ANIMAIS_DE_CORTE: [RegExp, string][] = [
  [/\b(porco|suin[oa]s?)\b/, 'Porco'],
  [/\b(frango|galinha)\b/, 'Frango'],
  [/\b(boi|bovin[oa]s?|gado)\b/, 'Boi'],
]

function corteDoPedido(base: BaseMavi, pedido: ItemPedido): CorteBase | null {
  const termo = aplicarSinonimos(pedido.termo)
  // "costela de porco" não pode cair na costela de boi só porque ela vem antes.
  const animal = ANIMAIS_DE_CORTE.find(([padrao]) => padrao.test(termo))?.[1]
  const cortes = base.cortes.filter((corte) => !animal || corte.animal === animal)
  const direto = cortes.find((corte) => {
    const nome = normalizarTexto(`${corte.animal} ${corte.corte}`)
    const soCorte = normalizarTexto(corte.corte)
    return termo === soCorte || termo === nome || nome.includes(termo) || termo.includes(soCorte)
  })
  if (pedido.unidadeCompra !== 'kg' && pedido.unidadeCompra !== 'g') {
    // Sem peso, só o nome inequívoco do corte vira item por kg: "costela de
    // porco", "pernil", "picanha". Termo genérico ("frango", "carne") não é
    // corte e segue para o matching comum.
    if (!direto) return null
    const soCorte = normalizarTexto(direto.corte)
    const nome = normalizarTexto(`${direto.animal} ${direto.corte}`)
    // "carne moída" é nome de preparo genérico, não corte de balcão: sem peso
    // e sem animal nomeado, não vira item por kg.
    const inequivoco =
      termo === nome ||
      (animal !== undefined && termo.startsWith(`${soCorte} `)) ||
      (!termo.includes(' ') && termo === soCorte)
    return inequivoco ? direto : null
  }
  if (direto) return direto

  // "peito de frango" e "filé de frango": mesmas palavras em outra ordem.
  const palavras = tokensDe(termo).filter(
    (p) => p !== 'de' && p !== 'da' && p !== normalizarTexto(animal ?? ''),
  )
  if (!animal || palavras.length === 0) return null
  const comTodas = cortes.filter((corte) => {
    const doCorte = tokensDe(corte.corte)
    return palavras.every((palavra) => doCorte.includes(palavra))
  })
  return comTodas.find((corte) => tokensDe(corte.corte)[0] === palavras[0]) ?? comTodas[0] ?? null
}

export function resolverItem(base: BaseMavi, pedido: ItemPedido): LinhaMavi {
  const corte = corteDoPedido(base, pedido)
  if (corte) {
    // Item por kg se expressa sempre em kg: "750 g de peito" vira 0,75 kg e
    // corte pedido sem peso ("costela de porco") entra como 1 kg.
    const normalizado: ItemPedido =
      pedido.unidadeCompra === 'g'
        ? { ...pedido, quantidadeCompra: pedido.quantidadeCompra / 1000, unidadeCompra: 'kg' }
        : pedido.unidadeCompra === 'un'
          ? { ...pedido, quantidadeCompra: 1, unidadeCompra: 'kg' }
          : pedido
    return {
      pedido: normalizado,
      estado: {
        tipo: 'por_kg',
        corteId: normalizarTexto(`${corte.animal}-${corte.corte}`).replace(/ /g, '-'),
        // "Frango inteiro" é o nome natural do corte inteiro, não "Inteiro (Frango)".
        rotulo:
          corte.corte === 'Inteiro'
            ? `${corte.animal} ${normalizarTexto(corte.corte)}`
            : `${corte.corte} (${corte.animal})`,
      },
    }
  }
  const resultado = resolverItemMatching(base, pedido)
  return { pedido, estado: resultado.estado }
}

export function revalidarEstado(base: BaseMavi, estado: EstadoMavi): EstadoMavi {
  const linhas = estado.linhas.map((linha) => {
    if (linha.estado.tipo === 'resolvido') {
      const produto = produtoDaBase(base, linha.estado.produtoId)
      const ofertas = ofertasDoProduto(base, linha.estado.produtoId)
      if (produto && ofertas.length > 0) return linha
      const resolvido = resolverItem(base, linha.pedido)
      if (resolvido.estado.tipo === 'resolvido') return resolvido
      return {
        pedido: linha.pedido,
        estado: {
          tipo: 'nao_encontrado',
          motivo: 'saiu_da_base',
          opcoes:
            resolvido.estado.tipo === 'ambiguo' || resolvido.estado.tipo === 'nao_encontrado'
              ? resolvido.estado.opcoes
              : [],
        } satisfies EstadoItemMavi,
      }
    }
    if (linha.estado.tipo === 'por_kg') return resolverItem(base, linha.pedido)
    return resolverItem(base, linha.pedido)
  })
  return { ...estado, linhas, versaoBase: base.versao }
}

export function aplicarOperacao(
  base: BaseMavi,
  estado: EstadoMavi,
  operacao: OperacaoEditarLista,
): EstadoMavi {
  if (operacao.tipo === 'limpar') return { ...estado, linhas: [] }
  const linhas = estado.linhas.flatMap((linha) => {
    if (linha.pedido.linhaId !== operacao.linhaId) return [linha]
    if (operacao.tipo === 'remover') return []
    if (operacao.tipo === 'mudar_quantidade') {
      return [{ ...linha, pedido: { ...linha.pedido, quantidadeCompra: operacao.quantidade } }]
    }
    const produto = produtoDaBase(base, operacao.produtoId)
    if (!produto || ofertasDoProduto(base, operacao.produtoId).length === 0) return [linha]
    return [
      {
        pedido: { ...linha.pedido, origem: 'clique' as const },
        estado: {
          tipo: 'resolvido',
          produtoId: operacao.produtoId,
          generico: operacao.produtoId.startsWith('tipo~'),
          padraoEscolhido: false,
        } satisfies EstadoItemMavi,
      },
    ]
  })
  return { ...estado, linhas }
}

function ofertasPorKg(base: BaseMavi, linha: LinhaMavi, agora: Date): OfertaPorKgCard[] {
  if (linha.estado.tipo !== 'por_kg') return []
  const corte = corteDoPedido(base, linha.pedido)
  if (!corte) return []
  const kg =
    linha.pedido.unidadeCompra === 'g' ? linha.pedido.quantidadeCompra / 1000 : linha.pedido.quantidadeCompra
  return corte.ofertas
    .map((oferta) => {
      const coletadoEm =
        oferta.coletadoEm ?? base.coletasCarnes[oferta.mercado] ?? base.coletas[oferta.mercado] ?? ''
      return {
        mercadoId: oferta.mercado,
        mercadoNome: nomeMercado(base, oferta.mercado),
        precoKgCentavos: centavos(oferta.precoKg),
        subtotalCentavos: Math.round(centavos(oferta.precoKg) * kg),
        fonte: `site do ${nomeMercado(base, oferta.mercado)}`,
        fonteUrl: oferta.link ?? null,
        coletadoEm,
        coletaAntiga: coletadoEm ? coletaAntiga(coletadoEm, agora) : true,
      }
    })
    .sort((a, b) => a.precoKgCentavos - b.precoKgCentavos)
}

export function linhaCard(base: BaseMavi, linha: LinhaMavi, agora = new Date()): LinhaCard {
  const produtoId = linha.estado.tipo === 'resolvido' ? linha.estado.produtoId : null
  const produto = produtoId ? produtoCard(base, produtoId) : null
  const menor = produtoId ? ofertasDoProduto(base, produtoId)[0] : undefined
  const opcoes =
    linha.estado.tipo === 'ambiguo' || linha.estado.tipo === 'nao_encontrado'
      ? linha.estado.opcoes
      : produtoId
        ? [
            opcaoDoProduto(
              base,
              produtoId,
              linha.estado.tipo === 'resolvido' && linha.estado.padraoEscolhido
                ? 'padrao_barato'
                : 'alternativa',
              agora,
            ),
          ].filter((o): o is NonNullable<typeof o> => Boolean(o))
        : []
  return {
    linhaId: linha.pedido.linhaId,
    textoOriginal: linha.pedido.textoOriginal,
    rotulo: produto?.nome ?? (linha.estado.tipo === 'por_kg' ? linha.estado.rotulo : linha.pedido.termo),
    quantidadeCompra: linha.pedido.quantidadeCompra,
    unidadeCompra: linha.pedido.unidadeCompra,
    estado: linha.estado.tipo,
    produtoId,
    padraoEscolhido: linha.estado.tipo === 'resolvido' ? linha.estado.padraoEscolhido : false,
    opcoes,
    menorOferta: menor ? ofertaCard(base, menor, agora) : null,
    ofertasPorKg: ofertasPorKg(base, linha, agora),
    entraNoTotal: linha.estado.tipo === 'resolvido',
    motivoForaDoTotal:
      linha.estado.tipo === 'por_kg'
        ? 'Item por kg fica fora do total de pacotes nesta fase.'
        : linha.estado.tipo === 'ambiguo'
          ? 'Escolha uma opção para entrar no total.'
          : linha.estado.tipo === 'nao_encontrado'
            ? 'Item não encontrado na base atual.'
            : null,
  }
}

interface PrecoLinhaMercado {
  precoCentavos: number
  coletadoEm: string
  usaClube: boolean
}

function precoDaLinhaNoMercado(
  base: BaseMavi,
  linha: LinhaMavi,
  mercadoId: string,
  mercadosClube: Set<string>,
): PrecoLinhaMercado | undefined {
  if (linha.estado.tipo !== 'resolvido') return undefined
  const oferta = ofertasDoProduto(base, linha.estado.produtoId).find((o) => o.marketId === mercadoId)
  if (!oferta) return undefined
  const usaClube = Boolean(oferta.club && mercadosClube.has(mercadoId))
  return {
    precoCentavos: centavos(usaClube && oferta.club ? oferta.club.price : oferta.price),
    coletadoEm: oferta.collectedAt,
    usaClube,
  }
}

export function compararTotal(
  base: BaseMavi,
  estado: EstadoMavi,
  agora = new Date(),
): { completos: TotalMercadoCard[]; incompletos: TotalMercadoCard[]; divisao: DivisaoCard | null } {
  const resolvidas = estado.linhas.filter((l) => l.estado.tipo === 'resolvido')
  // Item ambíguo ou não encontrado impede chamar qualquer total de completo:
  // ele entra como faltante em todos os mercados. Por kg fica fora do total
  // de pacotes por regra, rotulado no card da linha.
  const pendentes = estado.linhas.filter(
    (l) => l.estado.tipo === 'ambiguo' || l.estado.tipo === 'nao_encontrado',
  )
  if (resolvidas.length === 0) return { completos: [], incompletos: [], divisao: null }
  const mercadosClube = new Set(estado.preferencias.mercadosClube)
  const itens = resolvidas.map((linha) => ({
    productId: linha.estado.tipo === 'resolvido' ? linha.estado.produtoId : '',
    qtd: linha.pedido.quantidadeCompra,
    linha,
  }))

  const totaisBase = totaisPorMercado(
    itens,
    base.mercados.map((m) => m.id),
    (produtoId, mercadoId) => {
      const item = itens.find((i) => i.productId === produtoId)
      const preco = item ? precoDaLinhaNoMercado(base, item.linha, mercadoId, mercadosClube) : undefined
      return preco ? preco.precoCentavos / 100 : undefined
    },
  )

  const cards: TotalMercadoCard[] = totaisBase.map((total) => {
    let totalCentavos = 0
    let dataMaisAntiga: string | null = null
    let usaClube = false
    const faltantes: TotalMercadoCard['faltantes'] = []
    for (const item of itens) {
      const preco = precoDaLinhaNoMercado(base, item.linha, total.marketId, mercadosClube)
      if (!preco) {
        faltantes.push({
          linhaId: item.linha.pedido.linhaId,
          rotulo: linhaCard(base, item.linha, agora).rotulo,
        })
        continue
      }
      totalCentavos += Math.round(preco.precoCentavos * item.qtd)
      usaClube ||= preco.usaClube
      if (!dataMaisAntiga || preco.coletadoEm < dataMaisAntiga) dataMaisAntiga = preco.coletadoEm
    }
    return {
      mercadoId: total.marketId,
      mercadoNome: nomeMercado(base, total.marketId),
      totalCentavos,
      itensComPreco: total.comPreco,
      totalItens: total.totalProdutos + pendentes.length,
      completo: total.completo && pendentes.length === 0,
      faltantes: [
        ...faltantes,
        ...pendentes.map((linha) => ({
          linhaId: linha.pedido.linhaId,
          rotulo: linhaCard(base, linha, agora).rotulo,
        })),
      ],
      dataMaisAntiga,
      coletaAntiga: dataMaisAntiga ? coletaAntiga(dataMaisAntiga, agora) : false,
      usaClube,
    }
  })

  const completos = cards.filter((c) => c.completo).sort((a, b) => a.totalCentavos - b.totalCentavos)
  const incompletos = cards
    .filter((c) => !c.completo && c.itensComPreco > 0)
    .sort((a, b) => b.itensComPreco - a.itensComPreco || a.totalCentavos - b.totalCentavos)

  let divisao: DivisaoCard | null = null
  const melhorUnico = completos[0]
  if (melhorUnico && base.mercados.length >= 2) {
    let melhorPar: DivisaoCard | null = null
    for (let i = 0; i < base.mercados.length; i++) {
      for (let j = i + 1; j < base.mercados.length; j++) {
        const par = [base.mercados[i].id, base.mercados[j].id]
        const compras = new Map<string, DivisaoCard['compras'][number]>()
        let totalCentavos = 0
        let dataMaisAntiga: string | null = null
        let completa = true
        for (const item of itens) {
          const opcoes = par
            .map((mercadoId) => ({
              mercadoId,
              preco: precoDaLinhaNoMercado(base, item.linha, mercadoId, mercadosClube),
            }))
            .filter((o): o is { mercadoId: string; preco: PrecoLinhaMercado } => Boolean(o.preco))
            .sort((a, b) => a.preco.precoCentavos - b.preco.precoCentavos)
          if (opcoes.length === 0) {
            completa = false
            break
          }
          const escolha = opcoes[0]
          const subtotal = Math.round(escolha.preco.precoCentavos * item.qtd)
          totalCentavos += subtotal
          if (!dataMaisAntiga || escolha.preco.coletadoEm < dataMaisAntiga) {
            dataMaisAntiga = escolha.preco.coletadoEm
          }
          const compra = compras.get(escolha.mercadoId) ?? {
            mercadoId: escolha.mercadoId,
            mercadoNome: nomeMercado(base, escolha.mercadoId),
            totalCentavos: 0,
            linhas: [],
          }
          compra.totalCentavos += subtotal
          compra.linhas.push({
            linhaId: item.linha.pedido.linhaId,
            produtoId: item.productId,
            quantidade: item.qtd,
            precoCentavos: escolha.preco.precoCentavos,
          })
          compras.set(escolha.mercadoId, compra)
        }
        if (!completa || compras.size !== 2) continue
        const economiaCentavos = melhorUnico.totalCentavos - totalCentavos
        const economiaPct =
          melhorUnico.totalCentavos > 0 ? (economiaCentavos / melhorUnico.totalCentavos) * 100 : 0
        const candidata: DivisaoCard = {
          compras: [...compras.values()].sort((a, b) => b.totalCentavos - a.totalCentavos),
          totalCentavos,
          mercadoUnicoId: melhorUnico.mercadoId,
          mercadoUnicoNome: melhorUnico.mercadoNome,
          mercadoUnicoTotalCentavos: melhorUnico.totalCentavos,
          economiaCentavos,
          economiaPct,
          dataMaisAntiga,
        }
        if (!melhorPar || candidata.totalCentavos < melhorPar.totalCentavos) melhorPar = candidata
      }
    }
    if (melhorPar && melhorPar.economiaCentavos >= 2000 && melhorPar.economiaPct >= 10) {
      divisao = melhorPar
    }
  }

  return { completos, incompletos, divisao }
}

export function maioresDiferencas(base: BaseMavi, limite = 10, agora = new Date()): DiferencaCard[] {
  const lista: DiferencaCard[] = []
  for (const produto of base.produtos) {
    const ofertas = ofertasDoProduto(base, produto.id)
    if (ofertas.length < 2) continue
    const menor = ofertas[0]
    const maior = ofertas[ofertas.length - 1]
    const diferencaCentavos = centavos(maior.price) - centavos(menor.price)
    if (diferencaCentavos <= 0) continue
    const tamanho = tamanhoDe(produto)
    lista.push({
      produtoId: produto.id,
      nome: produto.name,
      marca: produto.brand,
      tamanhoRotulo: tamanho ? rotuloDoTamanho(tamanho) : produto.unit,
      menor: ofertaCard(base, menor, agora),
      maior: ofertaCard(base, maior, agora),
      diferencaCentavos,
    })
  }
  return lista
    .sort((a, b) => b.diferencaCentavos - a.diferencaCentavos || a.produtoId.localeCompare(b.produtoId))
    .slice(0, Math.min(Math.max(limite, 1), 20))
}

export function faqDoSite(
  base: BaseMavi,
  faqId: FaqId,
): { texto: string; links: { rotulo: string; href: string }[] } {
  const mercados = base.mercados.map((m) => m.shortName).join(', ')
  const ultimaColeta = Object.values(base.coletas).sort().at(-1)
  const data = ultimaColeta ? ultimaColeta.slice(0, 10).split('-').reverse().join('/') : 'data não informada'
  switch (faqId) {
    case 'como_funciona':
      return {
        texto:
          'Primeiro a gente monta sua lista de compras conversando, sem preço. Quando ela estiver pronta, você toca em Comparar preços e eu busco os produtos dela nos mercados de Cascavel, mostrando o menor preço e o total por mercado, com fonte e data de coleta.',
        links: [{ rotulo: 'Minha lista de compras', href: '/lista' }],
      }
    case 'fonte_precos':
      return {
        texto:
          'Os preços vêm das lojas online dos mercados acompanhados pelo Mercavel. Cada card mostra a fonte e a data da coleta.',
        links: [{ rotulo: 'Ver mercados', href: '/mercados' }],
      }
    case 'data_coleta':
      return {
        texto: `A coleta mais recente da base é de ${data}. No total da cesta, eu mostro a data mais antiga entre os itens usados.`,
        links: [],
      }
    case 'mercados':
      return {
        texto: `Hoje eu comparo estes mercados de Cascavel: ${mercados}.`,
        links: [{ rotulo: 'Ver mercados', href: '/mercados' }],
      }
    case 'clube':
      return {
        texto:
          'O total padrão usa o preço normal, que vale para todo mundo. Preço de clube aparece rotulado e só entra se você disser que tem clube naquele mercado.',
        links: [{ rotulo: 'Ver clubes', href: '/clubes' }],
      }
    case 'entrega':
      return {
        texto: 'Eu comparo preços e monto a lista. A compra e a entrega são feitas no mercado escolhido.',
        links: [],
      }
    case 'privacidade':
      return {
        texto: 'Sem conta no MVP: a lista fica no seu navegador. Não mande dado pessoal na conversa.',
        links: [{ rotulo: 'Privacidade', href: '/privacidade' }],
      }
    case 'cadastro':
      return {
        texto: 'É grátis e sem cadastro para montar a lista e comparar os preços.',
        links: [{ rotulo: 'Montar minha lista', href: '/lista?aba=comparar' }],
      }
  }
}

export function produtoComparado(
  base: BaseMavi,
  produtoId: string,
  agora = new Date(),
): { produto: ProdutoCard; ofertas: OfertaCard[] } | null {
  const produto = produtoCard(base, produtoId)
  if (!produto) return null
  return {
    produto,
    ofertas: ofertasDoProduto(base, produtoId).map((preco) => ofertaCard(base, preco, agora)),
  }
}
