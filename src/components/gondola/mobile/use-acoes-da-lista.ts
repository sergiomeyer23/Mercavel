'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { gerarUuid } from '../../../gondola/armazenamento'
import { adicionarOuSomar, reporItem } from '../../../gondola/lista-mobile-regras'
import { sugerirSetor, sugerirUnidade } from '../../../gondola/setores'
import {
  atualizarItensDaListaNoStore,
  atualizarListaNoStore,
  obterEstadoCliente,
} from '../../../gondola/store'
import { LIMITES_COMPRA } from '../../../gondola/tipos'
import type { ItemListaGenerica } from '../../../gondola/tipos'
import type { AvisoDaTela } from './AvisoDaLista'
import { idDoBotaoDaLinha } from './LinhaDoItem'
import type { AcoesDaLinha } from './LinhaDoItem'

const ESPERA_PARA_SUMIR_MS = 600
const DESTAQUE_MS = 1200

/** O botão da linha pode ainda não existir (item reposto agora): espera o React desenhar. */
function focarLinha(itemId: string): void {
  requestAnimationFrame(() => {
    document.getElementById(idDoBotaoDaLinha(itemId))?.focus({ preventScroll: true })
  })
}

interface Entrada {
  nomeLista: string
  apenasPendentes: boolean
  itemInicial: string | null
  aoSairParaComparar: (itemId: string) => void
}

export interface AcoesDaLista {
  linha: AcoesDaLinha
  itemAbertoId: string | null
  destacadoId: string | null
  /** Marcados há menos de 600 ms com o filtro ligado: a pessoa vê o check antes de o item sair. */
  saindo: ReadonlySet<string>
  aviso: AvisoDaTela | null
  avisar: (texto: string, desfazer?: () => void) => void
  sumirAviso: () => void
  /** Esc e Pronto: fecha e devolve o foco à linha. */
  fecharItem: () => void
  /** Trocou de lista: a linha não existe mais, não há foco para devolver. */
  linhaFechada: () => void
  adicionar: (nome: string, produtoId?: string) => void
}

export function useAcoesDaLista(entrada: Entrada): AcoesDaLista {
  const { nomeLista, apenasPendentes, itemInicial, aoSairParaComparar } = entrada
  const [itemAbertoId, setItemAbertoId] = useState(itemInicial)
  const [destacadoId, setDestacadoId] = useState<string | null>(null)
  const [saindo, setSaindo] = useState<ReadonlySet<string>>(new Set())
  const [aviso, setAviso] = useState<AvisoDaTela | null>(null)
  const avisosDados = useRef(0)
  const temporizadores = useRef(new Set<number>())

  useEffect(() => {
    const ativos = temporizadores.current
    return () => ativos.forEach((id) => window.clearTimeout(id))
  }, [])

  const depois = useCallback((ms: number, fazer: () => void) => {
    const id = window.setTimeout(() => {
      temporizadores.current.delete(id)
      fazer()
    }, ms)
    temporizadores.current.add(id)
  }, [])

  const avisar = useCallback((texto: string, desfazer?: () => void) => {
    avisosDados.current += 1
    setAviso({ chave: avisosDados.current, texto, desfazer })
  }, [])
  const sumirAviso = useCallback(() => setAviso(null), [])

  const fecharItem = useCallback(() => {
    if (itemAbertoId) focarLinha(itemAbertoId)
    setItemAbertoId(null)
  }, [itemAbertoId])

  const linhaFechada = useCallback(() => setItemAbertoId(null), [])

  const linha = useMemo<AcoesDaLinha>(
    () => ({
      aoMarcar(item) {
        atualizarListaNoStore((itens) => itens.map((i) => (i.id === item.id ? { ...i, pego: !i.pego } : i)))
        if (!apenasPendentes || item.pego) return
        setSaindo((atual) => new Set(atual).add(item.id))
        depois(ESPERA_PARA_SUMIR_MS, () => {
          setSaindo((atual) => new Set([...atual].filter((id) => id !== item.id)))
          setItemAbertoId((aberto) => (aberto === item.id ? null : aberto))
        })
      },
      aoAlternarAberto(id) {
        setItemAbertoId((aberto) => (aberto === id ? null : id))
        // O aviso flutua sobre o pé da lista, onde fica o "Pronto"; só o que tem desfazer espera.
        setAviso((atual) => (atual?.desfazer ? atual : null))
        focarLinha(id)
      },
      aoMudar(id, mudar) {
        atualizarListaNoStore((itens) => itens.map((i) => (i.id === id ? mudar(i) : i)))
      },
      aoRemover(item) {
        const { itens, listaAtivaId } = obterEstadoCliente()
        const indice = itens.findIndex((i) => i.id === item.id)
        if (indice < 0) return
        // O desfazer devolve o que está salvo agora, não a cópia que a linha desenhou.
        const removido = itens[indice]
        atualizarListaNoStore((atual) => atual.filter((i) => i.id !== item.id))
        setItemAbertoId(null)
        const vizinho = itens[indice + 1] ?? itens[indice - 1]
        if (vizinho) focarLinha(vizinho.id)
        avisar(`${removido.nome} removido`, () => {
          atualizarItensDaListaNoStore(listaAtivaId, (atual) => reporItem(atual, removido, indice))
          sumirAviso()
          focarLinha(removido.id)
        })
      },
      aoSairParaComparar,
    }),
    [apenasPendentes, aoSairParaComparar, avisar, depois, sumirAviso],
  )

  const adicionar = useCallback(
    (nomeBruto: string, produtoId?: string) => {
      const nome = nomeBruto.trim().slice(0, LIMITES_COMPRA.maxNomeItem)
      if (!nome) return
      const novo: ItemListaGenerica = {
        id: gerarUuid(),
        nome,
        quantidade: 1,
        unidade: sugerirUnidade(nome) ?? 'un',
        setor: sugerirSetor(nome, nomeLista),
        pego: false,
        precoGondola: null,
        modoPreco: 'unitario',
        ...(produtoId ? { produtoId } : {}),
      }
      const resultado = adicionarOuSomar(obterEstadoCliente().itens, novo)
      if (resultado.itens.length > LIMITES_COMPRA.maxItens) {
        avisar(`A lista já tem ${LIMITES_COMPRA.maxItens} itens. Remova um para adicionar outro.`)
        return
      }
      atualizarListaNoStore(() => resultado.itens)
      setDestacadoId(resultado.itemId)
      depois(DESTAQUE_MS, () => setDestacadoId((atual) => (atual === resultado.itemId ? null : atual)))
      avisar(resultado.jaEstava ? 'Já estava na lista. Quantidade atualizada.' : `${nome} entrou na lista`)
    },
    [avisar, depois, nomeLista],
  )

  return {
    linha,
    itemAbertoId,
    destacadoId,
    saindo,
    aviso,
    avisar,
    sumirAviso,
    fecharItem,
    linhaFechada,
    adicionar,
  }
}
