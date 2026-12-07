'use client'

import { useEffect, useState } from 'react'
import { Link } from '../navegacao'
import LinhaDeEnvio from '../colaboracao/LinhaDeEnvio'
import { repositorioLocal, totalDePontos, type Repositorio } from '../colaboracao/repositorio'
import { criarRepositorioServidor } from '../colaboracao/repositorio-servidor'
import { clienteSupabase } from '../colaboracao/supabase'
import type { Envio } from '../colaboracao/tipos'

export default function MeusEnvios() {
  const [repo] = useState<Repositorio>(() => {
    const cliente = clienteSupabase()
    return cliente ? criarRepositorioServidor(cliente) : repositorioLocal
  })
  const [usuario, setUsuario] = useState<string | null>(null)
  const [envios, setEnvios] = useState<Envio[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    Promise.all([repo.usuarioId(), repo.listar()]).then(
      ([id, lista]) => {
        if (!ativo) return
        setUsuario(id)
        setEnvios(lista)
      },
      () => {
        if (ativo) setErro('Não consegui carregar seus envios. Confira a conexão.')
      },
    )
    return () => {
      ativo = false
    }
  }, [repo, tentativa])

  const meus = (envios ?? []).filter((e) => e.usuarioId === usuario).sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Meus envios</h1>
          <p className="mt-1 text-sm text-gray-500">Preços de gôndola que você mandou. Pontos só contam quando o envio é confirmado.</p>
        </div>
        <div className="rounded-2xl bg-marca-600 px-5 py-3 text-white">
          <p className="text-[11px] font-semibold uppercase text-marca-200">seus pontos</p>
          <p className="text-3xl font-bold">{totalDePontos(envios ?? [], usuario ?? '')}</p>
        </div>
      </div>

      {erro ? (
        <div role="alert" className="space-y-2 rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <p className="text-sm text-gray-500">{erro}</p>
          <button
            onClick={() => {
              setErro(null)
              setEnvios(null)
              setTentativa((t) => t + 1)
            }}
            className="text-sm font-semibold text-marca-700 hover:underline"
          >
            tentar de novo
          </button>
        </div>
      ) : envios === null ? (
        <p className="py-10 text-center text-sm text-gray-500">carregando seus envios…</p>
      ) : meus.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-8 text-center">
          <p className="text-sm text-gray-500">Você ainda não enviou nenhum preço.</p>
          <Link to="/contribuir" className="mt-3 inline-block text-sm font-semibold text-marca-700 hover:underline">
            enviar o primeiro →
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {meus.map((e) => (
            <LinhaDeEnvio key={e.id} envio={e} />
          ))}
        </ul>
      )}
    </div>
  )
}
