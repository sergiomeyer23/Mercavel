'use client'

import { useEffect, useRef, useState } from 'react'
import { useCesta } from '../../context/BasketContext'
import { converterListaParaComparar, obterPareadorDaBase } from '../../gondola/lista-para-comparar'
import { obterEstadoCliente } from '../../gondola/store'

const CHAVE_LISTA_COMPARADA = 'mercavel:lista-comparada:v1'

/** O que muda a comparação: preço de gôndola e "pego" não entram. */
function assinarListaAtiva(): string {
  const { listaAtivaId, itens } = obterEstadoCliente()
  return JSON.stringify([listaAtivaId, itens.map((i) => [i.nome, i.quantidade, i.unidade, i.produtoId])])
}

function lerAssinatura(): string | null {
  try {
    return sessionStorage.getItem(CHAVE_LISTA_COMPARADA)
  } catch {
    return null
  }
}

function gravarAssinatura(assinatura: string): void {
  try {
    sessionStorage.setItem(CHAVE_LISTA_COMPARADA, assinatura)
  } catch {
    // sem armazenamento, cada entrada na comparação relê a lista
  }
}

interface PropsDaPonte {
  /** Link de lista compartilhada: a comparação é da lista recebida, não da lista da pessoa. */
  listaRecebida: boolean
}

/**
 * Leva a lista ativa inteira para a comparação ao abrir o fluxo. Só dentro de <ComDados>. Se a lista
 * não mudou desde a última vez, a cesta fica como está: o que a pessoa ajustou lá dentro continua.
 */
export default function PonteComparar({ listaRecebida }: PropsDaPonte) {
  const { substituir } = useCesta()
  const [convertida] = useState(() =>
    converterListaParaComparar(obterEstadoCliente().itens, obterPareadorDaBase()),
  )
  const levouRef = useRef(false)

  useEffect(() => {
    if (levouRef.current) return
    levouRef.current = true
    const assinatura = assinarListaAtiva()
    const mudou = assinatura !== lerAssinatura()
    gravarAssinatura(assinatura)
    if (listaRecebida || !mudou || obterEstadoCliente().itens.length === 0) return
    substituir(convertida.cesta)
  }, [convertida, listaRecebida, substituir])

  const { semEquivalente, quantidadeAproximada } = convertida
  if (listaRecebida || (semEquivalente.length === 0 && quantidadeAproximada.length === 0)) return null
  return (
    <div
      role="status"
      data-aviso-da-ponte=""
      className="space-y-1 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      {semEquivalente.length > 0 && (
        <p>
          <strong className="font-semibold">Fora da comparação</strong> (sem produto equivalente na base):{' '}
          {semEquivalente.join(', ')}.
        </p>
      )}
      {quantidadeAproximada.length > 0 && (
        <p>
          <strong className="font-semibold">Comparados em embalagens inteiras</strong>:{' '}
          {quantidadeAproximada.join(', ')}.
        </p>
      )}
    </div>
  )
}
