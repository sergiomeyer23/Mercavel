'use client'

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { acharProduto, aoCarregarDados } from '../data'
import { espelharProdutoNaListaAtual } from '../gondola/espelho-comparar'

export interface ItemCesta {
  productId: string
  qtd: number
}

interface CestaContexto {
  itens: ItemCesta[]
  qtdItens: number
  adicionar: (productId: string, nomeOpcional?: string) => void
  remover: (productId: string) => void
  mudarQtd: (productId: string, qtd: number) => void
  limpar: () => void
  substituir: (itens: ItemCesta[]) => void
}

const CestaContext = createContext<CestaContexto | null>(null)

// aceita qualquer coisa e devolve só itens válidos, sem repetidos e com qtd entre 1 e 999
export function limparItens(dados: unknown): ItemCesta[] {
  if (!Array.isArray(dados)) return []
  const vistos = new Set<string>()
  const itens: ItemCesta[] = []
  for (const item of dados) {
    if (!item || typeof item !== 'object') continue
    const { productId, qtd } = item as { productId?: unknown; qtd?: unknown }
    if (typeof productId !== 'string' || productId.length === 0 || vistos.has(productId)) continue
    if (typeof qtd !== 'number' || !Number.isFinite(qtd)) continue
    const quantidade = Math.min(Math.floor(qtd), 999)
    if (quantidade < 1) continue
    vistos.add(productId)
    itens.push({ productId, qtd: quantidade })
  }
  return itens
}

// formato do link de compartilhar: id:qtd,id:qtd
export function cestaParaTexto(itens: ItemCesta[]) {
  return itens.map((i) => `${i.productId}:${i.qtd}`).join(',')
}

export function cestaDoTexto(texto: string): ItemCesta[] {
  return limparItens(
    texto.split(',').map((parte) => {
      const [productId, qtd] = parte.split(':')
      return { productId, qtd: Number(qtd) }
    }),
  )
}

function lerCesta(): ItemCesta[] {
  try {
    const salvo = localStorage.getItem('cesta')
    if (!salvo) return []
    return limparItens(JSON.parse(salvo))
  } catch {
    return []
  }
}

// a base muda todo dia: produto que saiu some da cesta, e id antigo vira o atual
export function atualizarIds(itens: ItemCesta[], achar: (id: string) => { id: string } | undefined): ItemCesta[] {
  return limparItens(
    itens.flatMap((i) => {
      const produto = achar(i.productId)
      return produto ? [{ ...i, productId: produto.id }] : []
    }),
  )
}

// A cesta mora aqui, fora do React, e o localStorage é a fonte da verdade: o useSyncExternalStore
// lê daqui. Nada é lido do localStorage antes de alguém precisar (no servidor nunca), e só se grava
// quando a cesta muda — então ler a guardada nunca apaga a cesta da pessoa.
const CESTA_VAZIA: ItemCesta[] = []
let cestaEmMemoria: ItemCesta[] | null = null // null = ainda não leu do localStorage
const ouvintes = new Set<() => void>()

function cestaAtual(): ItemCesta[] {
  if (cestaEmMemoria === null) cestaEmMemoria = lerCesta()
  return cestaEmMemoria
}

function assinarCesta(avisar: () => void) {
  ouvintes.add(avisar)
  return () => {
    ouvintes.delete(avisar)
  }
}

function mesmosItens(a: ItemCesta[], b: ItemCesta[]) {
  return a.length === b.length && a.every((i, n) => i.productId === b[n].productId && i.qtd === b[n].qtd)
}

// aplica a mudança na forma funcional (atual => novo): o mesmo clique pode chamar isto várias vezes
// seguidas, e cada chamada precisa enxergar o resultado da anterior
function atualizarCesta(mudar: (atual: ItemCesta[]) => ItemCesta[]) {
  const atual = cestaAtual()
  const novo = mudar(atual)
  if (mesmosItens(atual, novo)) return
  cestaEmMemoria = novo
  try {
    localStorage.setItem('cesta', JSON.stringify(novo))
  } catch {
    // armazenamento indisponível ou cheio: a cesta continua funcionando na sessão
  }
  ouvintes.forEach((avisar) => avisar())
}

export function CestaProvider({ children }: { children: ReactNode }) {
  // no servidor e na hidratação a cesta é vazia (igual nos dois, sem erro de hidratação); logo
  // depois de abrir, o React troca pela cesta guardada. Se a página já trocou a cesta (link
  // compartilhado), ela já está em memória e é a da página que vale
  const itens = useSyncExternalStore(assinarCesta, cestaAtual, () => CESTA_VAZIA)
  // aviso rápido (popup) quando um produto entra na cesta
  const [aviso, setAviso] = useState<{ nome: string | undefined; chave: number } | null>(null)
  const avisoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function mostrarAviso(productId: string, nomeOpcional?: string) {
    const nome = nomeOpcional ?? acharProduto(productId)?.name
    setAviso({ nome, chave: Date.now() })
    if (avisoTimer.current) clearTimeout(avisoTimer.current)
    avisoTimer.current = setTimeout(() => setAviso(null), 5000)
  }

  // a base é baixada sob demanda: a cesta guardada só é conferida quando ela chegar
  // (sem pedir o download, pra home continuar leve)
  useEffect(() => {
    let ativo = true
    void aoCarregarDados().then(() => {
      if (ativo) atualizarCesta((atual) => atualizarIds(atual, acharProduto))
    })
    return () => {
      ativo = false
    }
  }, [])

  // tudo aqui atualiza a cesta pela forma funcional (atual => ...) porque o
  // mesmo clique pode chamar essas funções várias vezes seguidas - o botão da
  // cesta de exemplo adiciona 8 produtos de uma vez. lendo "itens" direto, todas
  // as chamadas enxergariam a mesma lista velha e só a última valeria.
  function adicionar(productId: string, nomeOpcional?: string) {
    atualizarCesta((atual) => {
      const jaTem = atual.find((i) => i.productId === productId)
      if (!jaTem) {
        return [...atual, { productId, qtd: 1 }]
      }
      return atual.map((i) => (i.productId === productId ? { ...i, qtd: i.qtd + 1 } : i))
    })
    // Sem nome conhecido (base ainda não baixada) não há o que escrever na lista da pessoa.
    const nome = nomeOpcional ?? acharProduto(productId)?.name
    if (nome) espelharProdutoNaListaAtual(productId, nome)
    mostrarAviso(productId, nomeOpcional)
  }

  function remover(productId: string) {
    atualizarCesta((atual) => atual.filter((i) => i.productId !== productId))
  }

  function mudarQtd(productId: string, qtd: number) {
    if (qtd <= 0) {
      remover(productId)
      return
    }
    atualizarCesta((atual) => atual.map((i) => (i.productId === productId ? { ...i, qtd } : i)))
  }

  function limpar() {
    atualizarCesta(() => [])
  }

  function substituir(novos: ItemCesta[]) {
    atualizarCesta(() => limparItens(novos))
  }

  const qtdItens = itens.reduce((total, i) => total + i.qtd, 0)

  return (
    <CestaContext.Provider value={{ itens, qtdItens, adicionar, remover, mudarQtd, limpar, substituir }}>
      {children}
      {aviso && (
        <div
          key={aviso.chave}
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-50 mx-auto grid max-w-md grid-cols-[auto_1fr_auto] items-center gap-x-3 rounded-2xl bg-[#111214] px-4 py-2 text-sm text-white shadow-2xl sm:inset-x-auto sm:right-6 sm:mx-0"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-marca-500 text-sm font-bold text-tinta-900">
            ✓
          </span>
          <p className="font-semibold">Adicionado para comparar</p>
          <Link
            href="/lista?aba=comparar"
            className="-mr-2 flex min-h-[44px] shrink-0 items-center px-2 text-sm font-semibold text-marca-400"
            onClick={() => setAviso(null)}
          >
            Ver comparação
          </Link>
          {/* o nome usa a largura toda e não é cortado: é no fim dele que vem o tamanho do produto */}
          {aviso.nome && <p className="col-span-3 pb-1 text-gray-300">{aviso.nome}</p>}
        </div>
      )}
    </CestaContext.Provider>
  )
}

export function useCesta() {
  const ctx = useContext(CestaContext)
  if (!ctx) {
    throw new Error('useCesta precisa estar dentro do CestaProvider')
  }
  return ctx
}
