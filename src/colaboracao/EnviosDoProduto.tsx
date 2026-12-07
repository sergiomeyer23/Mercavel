'use client'

import { useEffect, useState } from 'react'
import { Link } from '../navegacao'
import { markets } from '../data'
import { brl, dataHora } from '../utils'
import { precosConfirmadosDoProduto, type PrecoConfirmado } from './repositorio-servidor'

// preços de gôndola enviados pela comunidade e confirmados por outra pessoa
export default function EnviosDoProduto({ produtoId }: { produtoId: string }) {
  const [precos, setPrecos] = useState<PrecoConfirmado[]>([])

  useEffect(() => {
    let ativo = true
    precosConfirmadosDoProduto(produtoId).then((p) => {
      if (ativo) setPrecos(p)
    })
    return () => {
      ativo = false
    }
  }, [produtoId])

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-gray-900">Preço de gôndola (enviado por pessoas)</h2>
        <Link to="/contribuir" className="text-xs font-semibold text-marca-700 hover:underline">
          enviar um preço →
        </Link>
      </div>
      {precos.length === 0 ? (
        <p className="mt-2 text-sm text-gray-400">
          Ninguém enviou o preço de loja física desse produto ainda. Os valores acima vêm dos sites dos mercados.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-100">
          {precos.map((p) => (
            <li key={`${p.mercadoId}-${p.criadoEm}-${p.preco}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
              <span className="font-semibold text-gray-800">{markets.find((m) => m.id === p.mercadoId)?.name ?? 'Outro mercado'}</span>
              <span className="font-bold text-gray-900">{brl(p.preco)}</span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">confirmado</span>
              <span className="text-xs text-gray-400">{dataHora(p.criadoEm)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
