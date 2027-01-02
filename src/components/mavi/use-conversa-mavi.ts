'use client'

import { usePathname } from 'next/navigation'
import { useRef } from 'react'
import { useCesta } from '../../context/BasketContext'
import { registrarEvento } from '../../eventos'
import { contarPendentesAgora, useListaAtual } from '../../gondola/lista-atual'
import {
  atualizarListaNoStore,
  esvaziarListaMaviNoStore,
  ID_LISTA_MAVI,
  obterEstadoCliente,
} from '../../gondola/store'
import type { ItemListaGenerica } from '../../gondola/tipos'
import type { LinhaMavi } from '../../mavi/contratos'
import { idItemDaLinha } from './conciliar-lista'
import { novoId } from './guarda-local'
import { SAUDACAO_LISTA_VAZIA, saudacaoDaMavi, textoRecomecoNaLista } from './textos-painel'
import type { AcaoNaLista, MensagemChat } from './tipos-painel'
import { criarTravaDeRajada } from './trava-de-rajada'
import { useEstadoMavi } from './use-estado-mavi'
import type { EstadoDoPainel } from './use-estado-mavi'

const PEDE_COMPARACAO = /\b(comparar|compara|total|mais barato|onde sai|menor preco|menores precos)\b/i

const ROTA_LISTA = '/lista'

export interface ConversaMavi extends Omit<EstadoDoPainel, 'setMensagens' | 'enviarPedido'> {
  pendentes: ItemListaGenerica[]
  /** Todo item do cupom é linha da Mavi: só assim a comparação na conversa cobre a lista inteira. */
  comparaNaConversa: boolean
  enviarMensagem: (texto: string) => boolean
  continuarLista: () => void
  comecarDoZero: () => Promise<void>
  compararPrecos: () => void
  escolherOpcao: (linhaId: string, produtoId: string) => void
  mudarQuantidade: (item: ItemListaGenerica, quantidade: number) => void
}

function criarMensagem(autor: MensagemChat['autor'], texto: string): MensagemChat {
  return { id: novoId(), autor, texto }
}

export function useConversaMavi(reaberto: boolean): ConversaMavi {
  const cesta = useCesta()
  const { listaId, pendentes } = useListaAtual()
  // Em /lista a conversa mexe na lista que está na tela; nas outras rotas, na Lista da Mavi.
  const listaAlvo = usePathname() === ROTA_LISTA ? listaId : ID_LISTA_MAVI
  const { setMensagens, enviarPedido, ...painel } = useEstadoMavi(reaberto, listaAlvo)
  const { estado, carregando } = painel
  const travaAcaoRef = useRef(criarTravaDeRajada())
  const travaMensagemRef = useRef(criarTravaDeRajada())

  function acharLinha(item: ItemListaGenerica): LinhaMavi | undefined {
    if (listaId !== listaAlvo) return undefined
    return estado.linhas.find((linha) => idItemDaLinha(linha.pedido.linhaId) === item.id)
  }

  // A saudação acompanha o contador até a primeira interação; daí em diante vira histórico.
  function escrever(novas: MensagemChat[], pendentesNaSaudacao: number = contarPendentesAgora()) {
    const saudacao = criarMensagem('mavi', saudacaoDaMavi(pendentesNaSaudacao))
    setMensagens((atual) => [...(atual.length > 0 ? atual : [saudacao]), ...novas])
  }

  function enviarMensagem(textoBruto: string): boolean {
    const mensagem = textoBruto.trim()
    if (!mensagem || carregando || !travaMensagemRef.current.permitir(mensagem)) return false
    escrever([criarMensagem('pessoa', mensagem)])
    registrarEvento('mavi_mensagem_enviada', {
      caracteres: mensagem.length,
      itensNaLista: estado.linhas.length,
    })
    const mostrarComparacao =
      estado.linhas.length > 0 &&
      PEDE_COMPARACAO.test(mensagem.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))
    void enviarPedido({ acao: 'mensagem', mensagem, estado }, { mostrarComparacao }).then((resposta) => {
      if (!resposta || resposta.estado.linhas.length === 0) return
      registrarEvento('mavi_lista_montada', { itens: resposta.estado.linhas.length, modo: resposta.modo })
    })
    return true
  }

  function continuarLista() {
    escrever([criarMensagem('pessoa', 'Continuar minha lista')])
  }

  async function comecarDoZero() {
    if (carregando) return
    const pendentesAntes = contarPendentesAgora()
    if (estado.linhas.length > 0) {
      const resposta = await enviarPedido(
        { acao: 'editar_lista', mensagem: null, estado, operacao: { tipo: 'limpar' } },
        { silencioso: true, manterListaAtual: true },
      )
      // Sem resposta o estado da Mavi continua cheio: esvaziar só a gôndola deixaria os dois divergentes.
      if (!resposta) return
    }
    // Na lista em exibição sai só o que a conversa pôs: apagar os itens da pessoa, ou trocar de lista
    // por baixo dela, não é o que ela pediu.
    if (listaAlvo !== ID_LISTA_MAVI) {
      const recomeco = textoRecomecoNaLista(contarPendentesAgora())
      escrever([criarMensagem('pessoa', 'Começar do zero'), criarMensagem('mavi', recomeco)], pendentesAntes)
      return
    }
    const atual = obterEstadoCliente()
    if (atual.listaAtivaId === ID_LISTA_MAVI) {
      for (const item of atual.itens) if (item.produtoId) cesta.remover(item.produtoId)
    }
    escrever(
      [criarMensagem('pessoa', 'Começar do zero'), criarMensagem('mavi', SAUDACAO_LISTA_VAZIA)],
      pendentesAntes,
    )
    esvaziarListaMaviNoStore()
  }

  function compararPrecos() {
    if (carregando || estado.linhas.length === 0) return
    void enviarPedido(
      { acao: 'recalcular', mensagem: null, estado },
      { silencioso: true, mostrarComparacao: true },
    )
  }

  function podeAgirNaLista(acao: AcaoNaLista): boolean {
    return !carregando && travaAcaoRef.current.permitir(JSON.stringify(acao))
  }

  function escolherOpcao(linhaId: string, produtoId: string) {
    if (!podeAgirNaLista({ tipo: 'escolher_opcao', linhaId, produtoId })) return
    registrarEvento('mavi_opcao_escolhida')
    void enviarPedido(
      { acao: 'escolher_opcao', mensagem: null, estado, escolha: { linhaId, produtoId } },
      { silencioso: true },
    )
  }

  function mudarQuantidade(item: ItemListaGenerica, quantidade: number) {
    const linha = acharLinha(item)
    if (linha) {
      const { linhaId } = linha.pedido
      const operacao =
        quantidade <= 0
          ? ({ tipo: 'remover', linhaId } as const)
          : ({ tipo: 'mudar_quantidade', linhaId, quantidade } as const)
      if (!podeAgirNaLista(operacao)) return
      void enviarPedido({ acao: 'editar_lista', mensagem: null, estado, operacao }, { silencioso: true })
      return
    }
    // Item que entrou por fora da conversa ("+ comparar" ou /lista): a Mavi não o conhece.
    atualizarListaNoStore((itens) =>
      quantidade <= 0
        ? itens.filter((i) => i.id !== item.id)
        : itens.map((i) => (i.id === item.id ? { ...i, quantidade } : i)),
    )
    if (item.produtoId) cesta.mudarQtd(item.produtoId, Math.floor(quantidade))
  }

  return {
    ...painel,
    pendentes,
    comparaNaConversa: pendentes.length > 0 && pendentes.every((item) => acharLinha(item) !== undefined),
    enviarMensagem,
    continuarLista,
    comecarDoZero,
    compararPrecos,
    escolherOpcao,
    mudarQuantidade,
  }
}
