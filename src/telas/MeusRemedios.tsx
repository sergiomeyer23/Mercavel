'use client'

import { useEffect, useState } from 'react'
import { URL_MERCAVEL } from '../compartilhar'
import { MAXIMO_REMEDIOS, apagarRemedios, guardarRemedio, tirarRemedio, useMeusRemedios } from '../meus-remedios'
import type { MeuRemedio } from '../meus-remedios'
import { Link } from '../navegacao'
import { contaDoMes, lembreteMensal, parteDoEan } from '../remedios'
import type { Remedio } from '../remedios'
import { brl, diaCurto, precoVelho } from '../utils'
import { MEDIVEL } from '../verticais'

function BuscaDeRemedio({ naLista, cheia }: { naLista: Set<string>; cheia: boolean }) {
  const [texto, setTexto] = useState('')
  const [resposta, setResposta] = useState<{ termo: string; itens: Remedio[]; erro: boolean } | null>(null)
  const termo = texto.trim()
  const buscando = termo.length >= 3 && resposta?.termo !== termo

  useEffect(() => {
    if (termo.length < 3) return
    const controle = new AbortController()
    const espera = setTimeout(() => {
      fetch(`/api/medivel-remedios?q=${encodeURIComponent(termo)}`, { signal: controle.signal })
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error('falha na busca'))))
        .then((dados: { itens: Remedio[] }) => setResposta({ termo, itens: dados.itens, erro: false }))
        .catch(() => {
          if (!controle.signal.aborted) setResposta({ termo, itens: [], erro: true })
        })
    }, 300)
    return () => {
      clearTimeout(espera)
      controle.abort()
    }
  }, [termo])

  const pronta = resposta?.termo === termo ? resposta : null
  return (
    <section aria-labelledby="adicionar-remedio" className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
      <h2 id="adicionar-remedio" className="text-base font-bold text-gray-900">Adicionar remédio</h2>
      <input
        type="search"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        aria-label="nome do remédio"
        placeholder="Ex. losartana 50mg"
        className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-3 text-base focus:border-farma-500 focus:ring-2 focus:ring-farma-200"
      />
      <p role="status" className="mt-2 text-sm text-gray-600">
        {cheia
          ? `A lista vai até ${MAXIMO_REMEDIOS} remédios.`
          : buscando
            ? 'Buscando...'
            : pronta?.erro
              ? 'Não deu para buscar agora. Confira a conexão e tente de novo.'
              : pronta && pronta.itens.length === 0
                ? 'Nada com esse nome. Tente só o nome do remédio.'
                : ''}
      </p>
      {pronta && pronta.itens.length > 0 && (
        <ul className="mt-1 max-h-96 divide-y divide-gray-100 overflow-y-auto">
          {pronta.itens.map((r) => {
            const guardado = naLista.has(r.ean)
            return (
              <li key={r.ean} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="[overflow-wrap:anywhere] text-sm font-semibold text-gray-900">{r.nome}</p>
                  <p className="text-xs text-gray-600">
                    {r.marca && `${r.marca} · `}a partir de {brl(r.precos[0].preco)} · em {r.precos.length}{' '}
                    {r.precos.length === 1 ? 'farmácia' : 'farmácias'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={guardado || cheia}
                  onClick={() => guardarRemedio({ ean: r.ean, nome: r.nome, caixas: 1 })}
                  aria-label={guardado ? `${r.nome} já está na lista` : `adicionar ${r.nome}`}
                  className="min-h-[44px] shrink-0 rounded-lg border border-farma-300 bg-white px-3 text-sm font-semibold text-farma-700 hover:border-farma-500 disabled:border-gray-200 disabled:text-gray-500"
                >
                  {guardado ? 'na lista' : 'adicionar'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// baixa as partes de preço onde os remédios da lista estão; o servidor só vê o número da parte
function usePrecosDaLista(lista: MeuRemedio[]) {
  const [partes, setPartes] = useState<Record<number, Remedio[]>>({})
  const [falhou, setFalhou] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const faltam = [...new Set(lista.map((i) => parteDoEan(i.ean)))].filter((p) => !partes[p]).sort((a, b) => a - b).join(',')

  useEffect(() => {
    if (!faltam) return
    let ativo = true
    Promise.all(
      faltam.split(',').map(async (parte) => {
        const r = await fetch(`/api/medivel-remedios/${parte}`)
        if (!r.ok) throw new Error('falha ao carregar os preços')
        return [Number(parte), (await r.json()) as Remedio[]] as const
      }),
    ).then(
      (novas) => {
        if (!ativo) return
        setFalhou(false)
        setPartes((p) => ({ ...p, ...Object.fromEntries(novas) }))
      },
      () => ativo && setFalhou(true),
    )
    return () => {
      ativo = false
    }
  }, [faltam, tentativa])

  return {
    achar: (ean: string) => partes[parteDoEan(ean)]?.find((r) => r.ean === ean),
    carregando: faltam !== '' && !falhou,
    falhou: falhou && faltam !== '',
    tentarDeNovo: () => {
      setFalhou(false)
      setTentativa((t) => t + 1)
    },
  }
}

function Lembrete() {
  const [dia, setDia] = useState(5)
  function baixar() {
    const arquivo = new Blob([lembreteMensal(dia, `${URL_MERCAVEL}/medivel/meus-remedios`)], { type: 'text/calendar' })
    const url = URL.createObjectURL(arquivo)
    const link = document.createElement('a')
    link.href = url
    link.download = 'lembrete-mercavel.ics'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <section aria-labelledby="lembrete" className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
      <h2 id="lembrete" className="text-base font-bold text-gray-900">Lembrete todo mês</h2>
      <p className="mt-1 text-sm text-gray-600">
        Baixa um lembrete para a agenda do seu celular. O texto não diz nome de remédio.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-gray-700">
          todo dia
          <select value={dia} onChange={(e) => setDia(Number(e.target.value))} className="min-h-[44px] rounded-lg border border-gray-300 bg-white px-3 text-base">
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </label>
        <button type="button" onClick={baixar} className="min-h-[44px] rounded-lg border border-farma-300 bg-white px-4 text-sm font-semibold text-farma-700 hover:border-farma-500">
          Baixar lembrete
        </button>
      </div>
    </section>
  )
}

export default function MeusRemedios() {
  const lista = useMeusRemedios()
  const { achar, carregando, falhou, tentarDeNovo } = usePrecosDaLista(lista)
  const itens = lista.map((item) => ({ item, remedio: achar(item.ean) }))
  const comPreco = itens.flatMap(({ item, remedio }) => (remedio ? [{ remedio, caixas: item.caixas }] : []))
  const conta = carregando || falhou ? null : contaDoMes(comPreco)
  const semPreco = itens.length - comPreco.length
  const melhorJunto = conta?.tudoJunto[0]
  const piorJunto = conta && conta.tudoJunto.length > 1 ? conta.tudoJunto[conta.tudoJunto.length - 1] : undefined

  return (
    <div className="space-y-5">
      <div>
        <Link to="/medivel" className="text-sm font-semibold text-farma-700 hover:underline">← Medivel</Link>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900">Meu remédio todo mês</h1>
        <p className="mt-1 max-w-2xl text-base text-gray-600">
          Monte a lista do que você compra todo mês e veja em qual farmácia de Cascavel ela sai mais barata.
        </p>
      </div>

      <BuscaDeRemedio naLista={new Set(lista.map((i) => i.ean))} cheia={lista.length >= MAXIMO_REMEDIOS} />

      {falhou && (
        <div role="alert" className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-700">
          Não deu para carregar os preços.{' '}
          <button type="button" onClick={tentarDeNovo} className="font-semibold text-farma-700 underline">Tentar de novo</button>
        </div>
      )}

      {conta && (
        <section aria-labelledby="conta-do-mes" className="rounded-2xl bg-farma-50 p-5">
          <h2 id="conta-do-mes" className="text-base font-bold text-gray-900">Sua conta do mês</h2>
          <dl className="mt-3 grid gap-4 sm:grid-cols-2">
            {/* tudo mais barato na mesma farmácia: um número só basta */}
            {conta.redesNoDividido > 1 && (
              <div>
                <dt className="text-sm text-gray-600">Cada um no mais barato, em {conta.redesNoDividido} farmácias</dt>
                <dd className="text-2xl font-bold tabular-nums text-farma-800">{brl(conta.dividido)}</dd>
              </div>
            )}
            <div>
              <dt className="text-sm text-gray-600">{melhorJunto ? `Tudo na ${melhorJunto.farmacia}` : 'Tudo em uma farmácia só'}</dt>
              <dd className={melhorJunto ? 'text-2xl font-bold tabular-nums text-gray-900' : 'text-sm text-gray-700'}>
                {melhorJunto ? brl(melhorJunto.total) : 'Nenhuma tem preço para a lista inteira.'}
              </dd>
            </div>
          </dl>
          {melhorJunto && piorJunto && piorJunto.total - melhorJunto.total >= 0.01 && (
            <p className="mt-3 text-sm text-gray-700">
              A mesma lista custa {brl(piorJunto.total)} na {piorJunto.farmacia}, {brl(piorJunto.total - melhorJunto.total)} a mais.
            </p>
          )}
          {semPreco > 0 && (
            <p className="mt-2 text-sm font-semibold text-amber-800">
              {semPreco === 1 ? 'Um item da lista está sem preço e ficou' : `${semPreco} itens da lista estão sem preço e ficaram`} fora da conta.
            </p>
          )}
        </section>
      )}

      {lista.length === 0 ? (
        <p className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-600">
          Sua lista está vazia. Busque o primeiro remédio acima.
        </p>
      ) : (
        <ul className="space-y-3">
          {itens.map(({ item, remedio }) => (
            <li key={item.ean} className="rounded-2xl border border-gray-200 bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="min-w-0 flex-1 basis-56 [overflow-wrap:anywhere] text-sm font-semibold text-gray-900">{item.nome}</p>
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 text-sm text-gray-600">
                    caixas
                    <select
                      value={item.caixas}
                      aria-label={`caixas por mês de ${item.nome}`}
                      onChange={(e) => guardarRemedio({ ...item, caixas: Number(e.target.value) })}
                      className="min-h-[44px] rounded-lg border border-gray-300 bg-white px-2 text-base"
                    >
                      {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                  <button type="button" onClick={() => tirarRemedio(item.ean)} aria-label={`tirar ${item.nome} da lista`} className="min-h-[44px] px-2 text-sm text-gray-600 underline hover:text-gray-900">
                    tirar
                  </button>
                </div>
              </div>
              {remedio ? (
                <ul className="mt-2 divide-y divide-gray-100 text-sm">
                  {remedio.precos.map((p, i) => (
                    <li key={p.farmacia} className="flex items-baseline justify-between gap-3 py-1.5">
                      <span className={i === 0 ? 'font-semibold text-gray-900' : 'text-gray-600'}>
                        {p.farmacia}{' '}
                        <span className={'text-xs font-normal ' + (precoVelho(p.dataColeta) ? 'text-amber-800' : 'text-gray-500')}>
                          preço de {diaCurto(p.dataColeta)}
                        </span>
                      </span>
                      <span className={'tabular-nums ' + (i === 0 ? 'font-bold text-farma-700' : 'text-gray-600')}>{brl(p.preco)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-gray-600">{carregando ? 'Carregando os preços...' : falhou ? '' : 'Sem preço em nenhuma farmácia hoje.'}</p>
              )}
            </li>
          ))}
        </ul>
      )}

      {lista.length > 0 && (
        <>
          <Lembrete />
          <button type="button" onClick={apagarRemedios} className="min-h-[44px] text-sm text-gray-600 underline hover:text-gray-900">
            Apagar a lista toda
          </button>
        </>
      )}

      <div className={`rounded-xl p-4 text-sm text-gray-700 ${MEDIVEL.fundoClaro}`}>
        <p>
          <strong>A lista fica só neste aparelho.</strong> A busca passa pelo nosso servidor para achar o remédio, mas a
          lista guardada não é enviada. Em aparelho compartilhado, apague a lista quando terminar.
        </p>
        <p className="mt-2">
          Preços dos sites das farmácias, sem desconto de convênio, de laboratório ou do Farmácia Popular. Não troque de
          remédio, marca ou dose sem falar com seu médico ou farmacêutico.
        </p>
      </div>
    </div>
  )
}
