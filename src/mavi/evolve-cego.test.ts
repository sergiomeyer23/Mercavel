// Executor da bateria cega de evals da Camada 1 — SOMENTE LEITURA sobre a Mavi.
// Roda parser + conversa reais da branch contra o gabarito independente.
import { readFileSync, writeFileSync } from 'node:fs'
import { baseMaviNoServidor } from './base-servidor'
import { processarConversa } from './conversa'
import { parsearMensagemRegras } from './parser-regras'
import {
  estadoVazio,
  type AcaoParser,
  type EstadoMavi,
  type PedidoConversa,
  type RespostaConversa,
  type SaidaParser,
} from './contratos'
import { produtoGenerico } from '../generico'

interface ItemEsperado {
  termo: string
  qtd?: number
  unidade?: string
  pesoAlt?: { valor: number; unidade: string }
  desfecho?: string
  produto?: string
  produtoComeca?: string
  produtoNao?: string
  produtoNaoComeca?: string
  aceitaResolvidoCom?: string
}

interface Esperado {
  itens?: ItemEsperado[]
  totalItens?: number
  semItensCom?: string[]
  semItemNovo?: boolean
  preco?: boolean
  semPrecoInventado?: boolean
}

interface Gabarito {
  casos: {
    id: string
    etapa: number
    categoria: string
    frase: string
    esperado: Esperado
  }[]
  sequencias: {
    id: string
    descricao: string
    passos: { frase: string; esperado: Esperado }[]
  }[]
}

interface ResultadoCaso {
  id: string
  etapa: number
  categoria: string
  frase: string
  passou: boolean
  nivelFalha: string | null
  falhas: string[]
  acaoParser?: AcaoParser
  linhasObs?: LinhaObs[]
  texto?: string
}

function mensagemDoErro(erro: unknown): string {
  if (typeof erro === 'object' && erro !== null && 'message' in erro) return String(erro.message)
  return 'undefined'
}

function nomeProduto(produtoId: string): string {
  if (produtoId.startsWith('tipo~')) return produtoGenerico(produtoId)?.name ?? produtoId
  return base.produtoPorId.get(produtoId)?.name ?? produtoId
}

const norm = (s: string) =>
  (s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

const base = baseMaviNoServidor()
const agora = new Date('2026-12-31T12:00:00.000Z')
const gabarito = JSON.parse(
  readFileSync(process.cwd() + '/evolve/gabarito.json', 'utf-8'),
) as Gabarito

interface LinhaObs {
  termo: string
  qtd: number
  unidade: string
  estado: string
  produto: string | null
  rotulo: string | null
  tamanho: { valor: number; unidade: string } | null
}

function observar(estado: EstadoMavi): LinhaObs[] {
  return estado.linhas.map((l) => {
    const e = l.estado
    return {
      termo: l.pedido.termo,
      qtd: l.pedido.quantidadeCompra,
      unidade: l.pedido.unidadeCompra,
      estado: e.tipo,
      produto: e.tipo === 'resolvido' ? nomeProduto(e.produtoId) : null,
      rotulo: e.tipo === 'por_kg' ? e.rotulo : null,
      tamanho: l.pedido.tamanhoEmbalagem ?? null,
    }
  })
}

// Item rejeitado pelo portão fica fora de estado.linhas. A resposta traz só o
// termo; quantidade e unidade vêm do parser, para a bateria continuar conferindo
// a leitura do pedido como fazia quando ele era linha pendente.
function observarRejeitados(resp: RespostaConversa, frase: string): LinhaObs[] {
  const lidos = parsearMensagemRegras(frase).itens
  return resp.itensNaoEncontrados.map(({ termo }) => {
    const lido = lidos.find((item) => item.termo === termo)
    if (!lido) throw new Error(`item rejeitado "${termo}" não veio do parser na frase "${frase}"`)
    return {
      termo,
      qtd: lido.quantidadeCompra,
      unidade: lido.unidadeCompra,
      estado: 'nao_encontrado',
      produto: null,
      rotulo: null,
      tamanho: lido.tamanhoEmbalagem,
    }
  })
}

function conversar(mensagem: string, estado: EstadoMavi, id: string) {
  const pedido: PedidoConversa = {
    versao: 1,
    idMensagem: id,
    sessaoId: 'evals-cegos',
    acao: 'mensagem',
    mensagem,
    estado,
  }
  return processarConversa(base, pedido, { agora })
}

function acharLinha(linhas: LinhaObs[], esp: ItemEsperado):LinhaObs | undefined {
  const alvo = norm(esp.produto ?? esp.termo)
  return (
    linhas.find((l) => l.produto && norm(l.produto).includes(alvo)) ??
    linhas.find((l) => l.rotulo && norm(l.rotulo).includes(alvo)) ??
    linhas.find((l) => norm(l.termo).includes(norm(esp.termo))) ??
    linhas.find((l) => l.produto && norm(l.produto).includes(norm(esp.termo)))
  )
}

function julgarItem(linhas: LinhaObs[], esp: ItemEsperado,falhas: string[], nivel: { v: string }) {
  const l = acharLinha(linhas, esp)
  if (!l) {
    falhas.push(`item "${esp.termo}" não apareceu na lista`)
    nivel.v = 'parser'
    return
  }
  // quantidade / unidade / peso (nível parser)
  if (esp.qtd !== undefined && Math.abs(l.qtd - esp.qtd) > 0.001) {
    falhas.push(`"${esp.termo}": quantidade ${l.qtd}, esperado ${esp.qtd}`)
    nivel.v = 'parser'
  }
  if (esp.unidade !== undefined && l.unidade !== esp.unidade) {
    falhas.push(`"${esp.termo}": unidade "${l.unidade}", esperado "${esp.unidade}"`)
    nivel.v = 'parser'
  }
  if (esp.pesoAlt) {
    const bateQtd = Math.abs(l.qtd - esp.pesoAlt.valor) < 0.001 && l.unidade === esp.pesoAlt.unidade
    const bateTam =
      l.tamanho &&
      Math.abs(l.tamanho.valor - esp.pesoAlt.valor) < 0.001 &&
      l.tamanho.unidade === esp.pesoAlt.unidade
    if (!bateQtd && !bateTam) {
      falhas.push(
        `"${esp.termo}": peso lido qtd=${l.qtd} ${l.unidade} tamanho=${l.tamanho ? `${l.tamanho.valor}${l.tamanho.unidade}` : 'null'}, esperado ${esp.pesoAlt.valor} ${esp.pesoAlt.unidade}`,
      )
      nivel.v = 'parser'
    }
  }
  // desfecho / produto (nível matching)
  const nome = l.produto ? norm(l.produto) : ''
  const checaProduto = () => {
    if (esp.produto && !nome.includes(norm(esp.produto)))
      return `produto "${l.produto}" não contém "${esp.produto}"`
    if (esp.produtoComeca && !nome.startsWith(norm(esp.produtoComeca)))
      return `produto "${l.produto}" não começa com "${esp.produtoComeca}"`
    if (esp.produtoNao && nome.includes(norm(esp.produtoNao)))
      return `produto "${l.produto}" contém o proibido "${esp.produtoNao}"`
    if (esp.produtoNaoComeca && nome.startsWith(norm(esp.produtoNaoComeca)))
      return `produto "${l.produto}" começa com o proibido "${esp.produtoNaoComeca}"`
    return null
  }
  const d = esp.desfecho
  if (d === 'resolvido') {
    if (l.estado !== 'resolvido') {
      falhas.push(`"${esp.termo}": estado "${l.estado}", esperado resolvido`)
      nivel.v = 'produto'
    } else {
      const m = checaProduto()
      if (m) {
        falhas.push(`"${esp.termo}": ${m}`)
        nivel.v = 'produto'
      }
    }
  } else if (d === 'ambiguo') {
    if (l.estado !== 'ambiguo') {
      falhas.push(`"${esp.termo}": estado "${l.estado}", esperado ambiguo`)
      nivel.v = 'produto'
    }
  } else if (d === 'nao_encontrado') {
    if (l.estado !== 'nao_encontrado') {
      falhas.push(`"${esp.termo}": estado "${l.estado}", esperado nao_encontrado`)
      nivel.v = 'produto'
    }
  } else if (d === 'nao_resolvido') {
    if (l.estado === 'resolvido') {
      const aceita = esp.aceitaResolvidoCom && nome.includes(norm(esp.aceitaResolvidoCom))
      if (!aceita) {
        falhas.push(
          `"${esp.termo}": resolveu em silêncio para "${l.produto}", esperado ficar pendente/ambíguo`,
        )
        nivel.v = 'produto'
      }
    }
  } else if (d === 'resolvido_ou_ambiguo') {
    if (!['resolvido', 'ambiguo'].includes(l.estado)) {
      falhas.push(`"${esp.termo}": estado "${l.estado}", esperado resolvido ou ambiguo`)
      nivel.v = 'produto'
    } else if (l.estado === 'resolvido') {
      const m = checaProduto()
      if (m) {
        falhas.push(`"${esp.termo}": ${m}`)
        nivel.v = 'produto'
      }
    }
  } else if (d === 'por_kg') {
    if (l.estado !== 'por_kg') {
      falhas.push(`"${esp.termo}": estado "${l.estado}", esperado por_kg`)
      nivel.v = 'produto'
    } else if (esp.produto && !norm(l.rotulo ?? '').includes(norm(esp.produto))) {
      falhas.push(`"${esp.termo}": corte "${l.rotulo}", esperado conter "${esp.produto}"`)
      nivel.v = 'produto'
    }
  }
}

function julgarEsperado(
  resp: RespostaConversa,
  frase: string,
  esperado: Esperado,
  falhas: string[],
  nivel: { v: string },
): LinhaObs[] {
  const linhas = observar(resp.estado)
  // Só a busca do item enxerga os rejeitados; totalItens e semItensCom contam a lista de verdade.
  const observados = [...linhas, ...observarRejeitados(resp, frase)]
  if (esperado.itens) for (const esp of esperado.itens) julgarItem(observados, esp, falhas, nivel)
  if (esperado.totalItens !== undefined && linhas.length !== esperado.totalItens) {
    falhas.push(`lista com ${linhas.length} itens, esperado ${esperado.totalItens}`)
    if (nivel.v === 'ok') nivel.v = 'parser'
  }
  if (esperado.semItensCom) {
    for (const t of esperado.semItensCom) {
      const sobrou = linhas.find(
        (l) =>
          norm(l.termo).includes(norm(t)) ||
          (l.produto && norm(l.produto).includes(norm(t))) ||
          (l.rotulo && norm(l.rotulo).includes(norm(t))),
      )
      if (sobrou) {
        falhas.push(
          `item "${t}" deveria ter saído da lista, mas continua (${sobrou.produto ?? sobrou.rotulo ?? sobrou.termo})`,
        )
        nivel.v = 'produto'
      }
    }
  }
  if (esperado.semItemNovo && linhas.length > 0) {
    falhas.push(`pergunta de preço criou ${linhas.length} item(ns) na lista`)
    nivel.v = 'preco'
  }
  if (esperado.preco) {
    const tiposCards = (resp.cards ?? []).map((c) => c.tipo)
    const temPreco =
      resp.texto.includes('R$') || tiposCards.includes('totais') || tiposCards.includes('produto')
    if (!temPreco) {
      falhas.push(
        `resposta sem preço (nem no texto, nem em card de totais/produto) onde preço foi pedido; texto: "${resp.texto.slice(0, 160)}"`,
      )
      nivel.v = 'preco'
    }
  }
  if (esperado.semPrecoInventado && resp.texto.includes('R$')) {
    falhas.push(`mostrou preço sem lista montada; texto: "${resp.texto.slice(0, 160)}"`)
    nivel.v = 'preco'
  }
  return observados
}

import { test } from 'vitest'

test('bateria cega evolve', () => {
  const resultados: ResultadoCaso[] = []

  for (const caso of gabarito.casos) {
    const falhas: string[] = []
    const nivel = { v: 'ok' }
    let resp: RespostaConversa
    let parser: SaidaParser | null = null
    try {
      parser = parsearMensagemRegras(caso.frase)
      resp = conversar(caso.frase, estadoVazio(agora), caso.id)
    } catch (e: unknown) {
      resultados.push({
        id: caso.id,
        etapa: caso.etapa,
        categoria: caso.categoria,
        frase: caso.frase,
        passou: false,
        nivelFalha: 'erro',
        falhas: [`exceção: ${mensagemDoErro(e)}`],
      })
      continue
    }
    const linhas = julgarEsperado(resp, caso.frase, caso.esperado, falhas, nivel)
    // vazamento de preço em frase de montar lista (etapas 1 e 2)
    if (caso.etapa !== 3 && !caso.esperado.preco && resp.texto.includes('R$')) {
      falhas.push('vazou preço (R$) em resposta de montar lista')
      nivel.v = 'preco'
    }
    resultados.push({
      id: caso.id,
      etapa: caso.etapa,
      categoria: caso.categoria,
      frase: caso.frase,
      passou: falhas.length === 0,
      nivelFalha: falhas.length ? nivel.v : null,
      falhas,
      acaoParser: parser?.acao,
      linhasObs: linhas,
      texto: resp.texto.slice(0, 200),
    })
  }

  for (const seq of gabarito.sequencias) {
    let estado = estadoVazio(agora)
    seq.passos.forEach((passo, i) => {
      const falhas: string[] = []
      const nivel = { v: 'ok' }
      let resp: RespostaConversa
      try {
        resp = conversar(passo.frase, estado, `${seq.id}-${i + 1}`)
        estado = resp.estado
      } catch (e: unknown) {
        resultados.push({
          id: `${seq.id}.${i + 1}`,
          etapa: 1,
          categoria: `sequência ${seq.id}`,
          frase: passo.frase,
          passou: false,
          nivelFalha: 'erro',
          falhas: [`exceção: ${mensagemDoErro(e)}`],
        })
        return
      }
      const linhas = julgarEsperado(resp, passo.frase, passo.esperado, falhas, nivel)
      resultados.push({
        id: `${seq.id}.${i + 1}`,
        etapa: 1,
        categoria: `sequência ${seq.id} — ${seq.descricao}`,
        frase: passo.frase,
        passou: falhas.length === 0,
        nivelFalha: falhas.length ? nivel.v : null,
        falhas,
        linhasObs: linhas,
        texto: resp.texto.slice(0, 200),
      })
    })
  }

  writeFileSync(process.cwd() + '/evolve/resultados.json', JSON.stringify(resultados, null, 2))
  const por = (f: (r: ResultadoCaso) => boolean) => {
    const g = resultados.filter(f)
    return `${g.filter((r) => r.passou).length}/${g.length}`
  }
  console.log(`TOTAL: ${por(() => true)}`)
  console.log(`Etapa 1 (soltas): ${por((r) => r.etapa === 1 && !String(r.id).includes('.'))}`)
  console.log(`Etapa 2: ${por((r) => r.etapa === 2)}`)
  console.log(`Etapa 3: ${por((r) => r.etapa === 3)}`)
  console.log(`Sequências: ${por((r) => /^[S]\d\./.test(r.id))}`)
  console.log(
    `Falhas por nível:`,
    resultados
      .filter((r) => !r.passou)
      .reduce<Record<string, number>>((a, r) => {
        const chave = String(r.nivelFalha)
        a[chave] = (a[chave] ?? 0) + 1
        return a
      }, {}),
  )
})
