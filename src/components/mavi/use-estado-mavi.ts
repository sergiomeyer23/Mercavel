'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { useCesta } from '../../context/BasketContext'
import type { ItemCesta } from '../../context/BasketContext'
import { mesclarLinhasDaMavi } from '../../gondola/mesclar-linhas-da-mavi'
import {
  atualizarItensDaListaNoStore,
  ID_LISTA_MAVI,
  obterEstadoCliente,
  sincronizarListaMaviNoStore,
} from '../../gondola/store'
import {
  itensParaCesta,
  itensParaListaCompras,
  lerEstadoGuardado,
  sincronizarCesta,
} from '../../mavi/cliente'
import { estadoVazio } from '../../mavi/contratos'
import type { CardMavi, EstadoMavi, PedidoConversa, RespostaConversa } from '../../mavi/contratos'
import { lerOuCriarSessao } from '../../mavi/sessao-anonima'
import { conciliarComLista, idItemDaLinha } from './conciliar-lista'
import { gravarEspelho, gravarEstado, lerEspelho, lerTextoDoEstado, novoId } from './guarda-local'
import type { CardLista, CardTotais, EnviarPedido, MensagemChat, OpcoesDoPedido } from './tipos-painel'

const LIMITE_DA_RESPOSTA_MS = 20000
const TEXTO_SEM_CONEXAO =
  'Não consegui falar com a base agora. Sua lista ficou guardada aqui — você pode buscar e montar na mão enquanto isso.'

export interface EstadoDoPainel {
  estado: EstadoMavi
  mensagens: MensagemChat[]
  setMensagens: Dispatch<SetStateAction<MensagemChat[]>>
  cardLista: CardLista | null
  cardTotais: CardTotais | null
  cardsExtras: CardMavi[]
  carregando: boolean
  comparacaoVisivel: boolean
  enviarPedido: EnviarPedido
}

function assinarLinha({ pedido, estado }: EstadoMavi['linhas'][number]): string {
  return JSON.stringify([pedido.linhaId, pedido.quantidadeCompra, pedido.unidadeCompra, estado])
}

function assinarLinhas(estado: EstadoMavi): string {
  return JSON.stringify(estado.linhas.map(assinarLinha))
}

function conciliarComStore(estado: EstadoMavi, listaId: string): EstadoMavi {
  const lista = obterEstadoCliente().listas.find((candidata) => candidata.id === listaId)
  return conciliarComLista(estado, lista?.itens)
}

/** Aplica na lista em exibição só a diferença entre o que foi pedido e o que voltou. */
function levarParaListaEmExibicao(
  listaId: string,
  antes: EstadoMavi,
  depois: EstadoMavi,
  lista: CardLista | undefined,
): void {
  const assinaturasAntes = new Set(antes.linhas.map(assinarLinha))
  const idsDepois = new Set(depois.linhas.map((linha) => linha.pedido.linhaId))
  const paraIdsDeItem = (linhas: EstadoMavi['linhas']) =>
    new Set(linhas.map((linha) => idItemDaLinha(linha.pedido.linhaId)))
  atualizarItensDaListaNoStore(listaId, (itens) =>
    mesclarLinhasDaMavi(itens, {
      itensDaMavi: lista ? itensParaListaCompras(lista.linhas) : [],
      mudados: paraIdsDeItem(depois.linhas.filter((linha) => !assinaturasAntes.has(assinarLinha(linha)))),
      removidos: paraIdsDeItem(antes.linhas.filter((linha) => !idsDepois.has(linha.pedido.linhaId))),
    }),
  )
}

/**
 * Estado da conversa, persistência e espelhos (gôndola e cesta). O cliente só guarda e desenha:
 * produto, preço e total vêm sempre do endpoint determinístico.
 */
export function useEstadoMavi(reaberto: boolean, listaAlvo: string): EstadoDoPainel {
  const alvoRef = useRef(listaAlvo)
  useEffect(() => {
    alvoRef.current = listaAlvo
  }, [listaAlvo])
  // Lista cuja conversa está carregada no painel; o pedido em andamento guarda a dele.
  const alvoCarregadoRef = useRef(listaAlvo)
  const cesta = useCesta()
  const cestaRef = useRef(cesta)
  useEffect(() => {
    cestaRef.current = cesta
  }, [cesta])

  const [estado, setEstado] = useState<EstadoMavi>(() => estadoVazio())
  const [mensagens, setMensagens] = useState<MensagemChat[]>([])
  const [cardLista, setCardLista] = useState<CardLista | null>(null)
  const [cardTotais, setCardTotais] = useState<CardTotais | null>(null)
  const [cardsExtras, setCardsExtras] = useState<CardMavi[]>([])
  const [carregando, setCarregando] = useState(false)
  const [comparacaoVisivel, setComparacaoVisivel] = useState(false)
  const sessaoRef = useRef<string | undefined>(undefined)
  const espelhoRef = useRef<ItemCesta[]>([])
  const iniciouRef = useRef(false)
  // Último estado que este painel leu ou gravou; undefined até a primeira leitura.
  const estadoGravadoRef = useRef<string | null | undefined>(undefined)

  const aplicarResposta = useCallback(
    (
      resposta: RespostaConversa,
      antes: EstadoMavi,
      mudouLista: boolean,
      opcoes: OpcoesDoPedido,
      alvo: string,
    ) => {
      const listaVazia = resposta.estado.linhas.length === 0
      const gravado = gravarEstado(resposta.estado, alvo)
      const lista = resposta.cards.find((c): c is CardLista => c.tipo === 'lista')
      if (alvo !== ID_LISTA_MAVI) {
        if (mudouLista) levarParaListaEmExibicao(alvo, antes, resposta.estado, lista)
      } else if (lista || listaVazia) {
        sincronizarListaMaviNoStore(lista ? itensParaListaCompras(lista.linhas) : [], {
          tornarAtual: mudouLista && !opcoes.manterListaAtual,
        })
      }
      // Chegou depois de a pessoa trocar de lista: já está guardado na lista certa, e o painel agora
      // mostra outra conversa.
      if (alvo !== alvoCarregadoRef.current) return
      setEstado(resposta.estado)
      estadoGravadoRef.current = gravado ?? estadoGravadoRef.current

      if (lista) setCardLista(lista)
      else if (listaVazia) setCardLista(null)
      const totais = resposta.cards.find((c): c is CardTotais => c.tipo === 'totais')
      if (totais) setCardTotais(totais)
      else if (listaVazia) setCardTotais(null)
      setCardsExtras(resposta.cards.filter((c) => c.tipo !== 'lista' && c.tipo !== 'totais'))

      // Lista primeiro, comparação depois: preço só aparece no clique em Comparar preços (ou pedido
      // explícito). Mudou a lista, a comparação antiga sai de cena até comparar de novo.
      if (opcoes.mostrarComparacao) setComparacaoVisivel(true)
      else if (mudouLista) setComparacaoVisivel(false)

      const espelhoNovo = itensParaCesta(resposta.estado)
      const cestaNova = sincronizarCesta(cestaRef.current.itens, espelhoRef.current, espelhoNovo)
      espelhoRef.current = espelhoNovo
      gravarEspelho(espelhoNovo)
      cestaRef.current.substituir(cestaNova)

      if (!opcoes.silencioso && resposta.texto) {
        setMensagens((atual) => [...atual, { id: novoId(), autor: 'mavi', texto: resposta.texto }])
      }
    },
    [],
  )

  const enviarPedido = useCallback<EnviarPedido>(
    async (pedido, opcoes = {}) => {
      const alvo = alvoCarregadoRef.current
      setCarregando(true)
      const controle = new AbortController()
      const timer = setTimeout(() => controle.abort(), LIMITE_DA_RESPOSTA_MS)
      try {
        const respostaHttp = await fetch('/api/mavi/conversa', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            versao: 1,
            idMensagem: novoId(),
            sessaoId: sessaoRef.current,
            ...pedido,
          } satisfies PedidoConversa),
          signal: controle.signal,
        })
        if (!respostaHttp.ok) throw new Error(`http_${respostaHttp.status}`)
        const resposta = (await respostaHttp.json()) as RespostaConversa
        // Recalcular só atualiza produto e preço: nunca conta como a pessoa mexendo na lista.
        const mudouLista =
          pedido.acao !== 'recalcular' && assinarLinhas(resposta.estado) !== assinarLinhas(pedido.estado)
        aplicarResposta(resposta, pedido.estado, mudouLista, opcoes, alvo)
        return resposta
      } catch {
        if (alvo !== alvoCarregadoRef.current) return null
        setCardsExtras([{ tipo: 'modo_manual', motivo: 'erro_recuperavel' }])
        if (!opcoes.silencioso) {
          setMensagens((atual) => [...atual, { id: novoId(), autor: 'mavi', texto: TEXTO_SEM_CONEXAO }])
        }
        return null
      } finally {
        clearTimeout(timer)
        setCarregando(false)
      }
    },
    [aplicarResposta],
  )

  const carregarGuardado = useCallback(
    (gravado: string | null) => {
      const guardado = lerEstadoGuardado(gravado)
      if (!guardado) return
      const alvo = alvoCarregadoRef.current
      const conciliado = conciliarComStore(guardado, alvo)
      // Gravar o conciliado já evita conciliar de novo a mesma diferença na próxima abertura.
      estadoGravadoRef.current =
        conciliado === guardado ? gravado : (gravarEstado(conciliado, alvo) ?? gravado)
      espelhoRef.current = lerEspelho()
      setEstado(conciliado)
      if (conciliado.linhas.length === 0) setCardLista(null)
      if (guardado.linhas.length === 0) return
      void enviarPedido({ acao: 'recalcular', mensagem: null, estado: conciliado }, { silencioso: true })
    },
    [enviarPedido],
  )

  const abrirConversaDaLista = useCallback(
    (listaId: string, gravado: string | null) => {
      alvoCarregadoRef.current = listaId
      estadoGravadoRef.current = gravado
      setMensagens([])
      setCardLista(null)
      setCardTotais(null)
      setCardsExtras([])
      setComparacaoVisivel(false)
      setEstado(estadoVazio())
      carregarGuardado(gravado)
    },
    [carregarGuardado],
  )

  useEffect(() => {
    if (iniciouRef.current) return
    iniciouRef.current = true
    // localStorage é sistema externo: lê depois da hidratação, sem divergir do servidor
    queueMicrotask(() => {
      try {
        sessaoRef.current = lerOuCriarSessao(localStorage)
        espelhoRef.current = lerEspelho()
        alvoCarregadoRef.current = alvoRef.current
        estadoGravadoRef.current = lerTextoDoEstado(alvoCarregadoRef.current)
        carregarGuardado(estadoGravadoRef.current)
      } catch {
        // armazenamento indisponível: começa do zero
      }
    })
  }, [carregarGuardado])

  // Escondido, o painel do widget não vê o que mudou em /mavi nem em /lista: sem reler ao reabrir,
  // a próxima mensagem gravaria a lista antiga por cima da nova.
  useEffect(() => {
    if (!reaberto) return
    queueMicrotask(() => {
      try {
        if (estadoGravadoRef.current === undefined) return
        const gravado = lerTextoDoEstado(listaAlvo)
        if (listaAlvo !== alvoCarregadoRef.current) {
          abrirConversaDaLista(listaAlvo, gravado)
          return
        }
        const guardado = lerEstadoGuardado(gravado)
        const mudouFora = gravado !== estadoGravadoRef.current
        if (guardado && (mudouFora || conciliarComStore(guardado, listaAlvo) !== guardado))
          carregarGuardado(gravado)
      } catch {
        // armazenamento indisponível: o painel segue com a lista que já tem
      }
    })
  }, [reaberto, listaAlvo, carregarGuardado, abrirConversaDaLista])

  return {
    estado,
    mensagens,
    setMensagens,
    cardLista,
    cardTotais,
    cardsExtras,
    carregando,
    comparacaoVisivel,
    enviarPedido,
  }
}
