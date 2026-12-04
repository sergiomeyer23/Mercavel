'use client'

import { Suspense, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { carregarDados, dadosProntos } from '../data'

export function Carregando({ texto = 'carregando preços...' }: { texto?: string }) {
  return (
    <div role="status" className="py-20 text-center text-sm text-gray-500">
      <span className="mx-auto mb-3 block h-6 w-6 animate-spin rounded-full border-2 border-marca-200 border-t-marca-600" />
      {texto}
    </div>
  )
}

// só mostra a página depois que a base de produtos e preços chegou (ela é baixada sob demanda)
export default function ComDados({ children }: { children: ReactNode }) {
  const [pronto, setPronto] = useState(dadosProntos)
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    if (pronto) return
    let ativo = true
    carregarDados().then(
      () => ativo && setPronto(true),
      () => ativo && setErro(true),
    )
    return () => {
      ativo = false
    }
  }, [pronto, tentativa])

  if (erro) {
    return (
      <div role="alert" className="py-20 text-center text-sm text-gray-500">
        <p>não deu pra carregar os preços. confira a conexão.</p>
        <button
          onClick={() => {
            setErro(false)
            setTentativa((t) => t + 1)
          }}
          className="mt-4 rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700"
        >
          tentar de novo
        </button>
      </div>
    )
  }
  if (!pronto) return <Carregando />
  return <Suspense fallback={<Carregando texto="abrindo a página..." />}>{children}</Suspense>
}
