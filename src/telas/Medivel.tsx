'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import type { FormEvent } from 'react'
import { Link } from '../navegacao'
import { lojaDaFarmacia, slugParaIdFarmacia } from '../farmacia'
import type { Remedio } from '../farmacia'
import CameraPreco from '../colaboracao/CameraPreco'
import type { FotoCapturada } from '../colaboracao/CameraPreco'
import { criarRepositorioServidor } from '../colaboracao/repositorio-servidor'
import { enviarPreco, repositorioLocal, type Repositorio } from '../colaboracao/repositorio'
import { MENSAGEM_DO_STATUS } from '../colaboracao/status'
import { clienteSupabase } from '../colaboracao/supabase'
import type { Envio } from '../colaboracao/tipos'
import { brl, precoVelho } from '../utils'
import { MEDIVEL } from '../verticais'
import BrandSymbol from '../components/brand/BrandSymbol'
import AvisarErroDoItem from '../components/AvisarErroDoItem'
import CompartilharAchado from '../components/CompartilharAchado'
import { linkAvisarErroDoItem } from '../contato'
import { URL_MERCAVEL, linkAchadoFarmacia } from '../compartilhar'
import LinksDoPosto from '../components/LinksDoPosto'
import LogoMarca from '../components/LogoMarca'
import { marcaDaFarmacia } from '../marcas'
import { Carregando } from '../components/ComDados'
import { CATEGORIAS_FARMACIA, categoriaInicial } from '../categorias-farmacia'
import { FundoCarrossel } from '../components/FotosDaPagina'

// data ISO (AAAA-MM-DD) -> DD/MM/AAAA, sem fuso: a data da coleta é um dia, não um instante
function formatarData(iso: string) {
  const [ano, mes, dia] = iso.slice(0, 10).split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : iso
}

// a URL não muda sozinha enquanto a tela está aberta: nada a assinar
const semAssinatura = () => () => {}

function Coleta({ data }: { data: string }) {
  return (
    <span className={precoVelho(data) ? 'font-semibold text-amber-700' : 'text-gray-500'}>coletado em {formatarData(data)}</span>
  )
}

function CartaoDoRemedio({ remedio }: { remedio: Remedio }) {
  const [menor, ...outras] = remedio.ofertas
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-gray-900">{remedio.nome}</p>
          <p className="text-xs text-gray-500">{[remedio.marca, menor.farmacia].filter(Boolean).join(' · ')}</p>
        </div>
        <LogoMarca marca={marcaDaFarmacia(menor.farmacia)} />
      </div>
      <p className="mt-2 text-lg font-bold text-gray-900">
        {brl(menor.preco)}
        {outras.length > 0 && <span className="ml-2 text-xs font-semibold text-farma-700">menor em {remedio.ofertas.length} farmácias</span>}
      </p>
      <p className="text-xs">
        <Coleta data={menor.dataColeta} />
      </p>
      {outras.length > 0 && (
        <ul className="mt-2 divide-y divide-gray-100 border-t border-gray-100 text-xs">
          {outras.map((o) => (
            <li key={o.farmacia} className="flex items-baseline justify-between gap-2 py-1.5">
              <span className="min-w-0">
                <span className="font-semibold text-gray-700">{o.farmacia}</span> · <Coleta data={o.dataColeta} />
              </span>
              <span className="shrink-0 font-semibold text-gray-900">{brl(o.preco)}</span>
            </li>
          ))}
        </ul>
      )}
      <LinksDoPosto posto={lojaDaFarmacia(menor.farmacia)} cor="farma" />
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
        <CompartilharAchado
          cor="farma"
          nome={remedio.nome}
          href={linkAchadoFarmacia({ nome: menor.nome, farmacia: menor.farmacia, preco: menor.preco, dataColeta: menor.dataColeta })}
        />
        <AvisarErroDoItem
          item={`${menor.nome} na ${menor.farmacia}`}
          href={linkAvisarErroDoItem({
            item: `${menor.nome} na ${menor.farmacia}`,
            url: `${URL_MERCAVEL}/medivel?q=${encodeURIComponent(menor.nome)}`,
            precoMostrado: `${brl(menor.preco)} (coleta ${formatarData(menor.dataColeta)})`,
          })}
        />
      </div>
    </div>
  )
}

export default function Medivel() {
  // A lista vem da API paginada (/api/medivel-precos): o navegador só recebe
  // 20 preços por vez, nunca a base inteira (74 mil preços, 15,5 MB).
  // a URL é lida via useSyncExternalStore: no servidor (e na hidratação) é vazia, e no navegador vale ?q= e ?categoria=
  const queryDaUrl = useSyncExternalStore(semAssinatura, () => window.location.search, () => '')
  const paramsDaUrl = new URLSearchParams(queryDaUrl)
  // vindo da busca única do site (/busca), o termo chega em ?q= e já entra no filtro
  const filtroDaUrl = (paramsDaUrl.get('q') ?? '').slice(0, 80)
  // null = a pessoa ainda não mexeu: vale o que veio na URL; depois que ela mexe, vale o que ela escolheu
  const [filtroDigitado, setFiltro] = useState<string | null>(null)
  const [categoriaEscolhida, setCategoriaFiltro] = useState<string | null>(null)
  const filtro = filtroDigitado ?? filtroDaUrl
  // vindo da tela Categorias, a categoria chega em ?categoria=; sem nada na URL e sem busca, abre em Medicamentos
  const categoriaFiltro = categoriaEscolhida ?? categoriaInicial(paramsDaUrl, filtro)
  const [farmaciaFiltro, setFarmaciaFiltro] = useState('')
  const [pagina, setPagina] = useState(1)
  const [tentativa, setTentativa] = useState(0)
  const [resultadoBusca, setResultadoBusca] = useState<{
    grupos: Remedio[]
    total: number
    porFarmacia: { farmacia: string; total: number }[]
    ultimaAtualizacao: string | null
    totalPaginas: number
  } | null>(null)
  // chave da última busca que terminou (com ou sem erro): "carregando" é quando a busca atual ainda não terminou
  const [buscaTerminada, setBuscaTerminada] = useState<string | null>(null)
  const chaveDaBusca = JSON.stringify([filtro, farmaciaFiltro, categoriaFiltro, pagina, tentativa])
  const carregando = buscaTerminada !== chaveDaBusca
  const [erroCarregar, setErroCarregar] = useState(false)

  const [repo] = useState<Repositorio>(() => {
    const cliente = clienteSupabase()
    return cliente ? criarRepositorioServidor(cliente) : repositorioLocal
  })
  const [medicamento, setMedicamento] = useState('')
  const [farmacia, setFarmacia] = useState('')
  const [preco, setPreco] = useState('')
  const [foto, setFoto] = useState<FotoCapturada | null>(null)
  const [aceito, setAceito] = useState(false)
  const [resultado, setResultado] = useState<Envio | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  // busca com espera de 300 ms enquanto digita, pra não pedir uma página por tecla
  useEffect(() => {
    let ativo = true
    const espera = setTimeout(() => {
      const params = new URLSearchParams({ q: filtro, farmacia: farmaciaFiltro, categoria: categoriaFiltro, page: String(pagina), perPage: '20', agrupar: '1' })
      fetch(`/api/medivel-precos?${params}`)
        .then((r) => {
          if (!r.ok) throw new Error('falha na busca')
          return r.json()
        })
        .then((dados) => {
          if (!ativo) return
          setResultadoBusca(dados)
          setErroCarregar(false)
          setBuscaTerminada(chaveDaBusca)
        })
        .catch(() => {
          if (!ativo) return
          setErroCarregar(true)
          setBuscaTerminada(chaveDaBusca)
        })
    }, 300)
    return () => {
      ativo = false
      clearTimeout(espera)
    }
  }, [filtro, farmaciaFiltro, categoriaFiltro, pagina, tentativa, chaveDaBusca])

  const grupos = resultadoBusca?.grupos ?? []
  const total = resultadoBusca?.total ?? 0
  const porFarmacia = resultadoBusca?.porFarmacia ?? []
  const atualizacao = resultadoBusca?.ultimaAtualizacao ?? null
  const totalPaginas = resultadoBusca?.totalPaginas ?? 1

  const valor = Number(preco.replace(',', '.'))
  const faltam = [
    !medicamento.trim() ? 'escrever o remédio' : null,
    !farmacia.trim() ? 'escrever a farmácia' : null,
    !(valor > 0) ? 'digitar um preço válido' : null,
    !foto ? 'tirar a foto da etiqueta' : null,
    !aceito ? 'aceitar o envio' : null,
  ].filter((f): f is string => f !== null)
  const prontoParaEnviar = faltam.length === 0

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!prontoParaEnviar || !foto || enviando) return
    setErro(null)
    setEnviando(true)
    try {
      const usuarioId = await repo.usuarioId()
      const meus = await repo.listar()
      const hoje = new Date().toDateString()
      setResultado(
        await enviarPreco(
          {
            usuarioId,
            // texto livre com prefixo farma-: o trigger do banco aceita ids nesse
            // formato sem exigir que o remédio ou a farmácia existam numa base
            produtoId: slugParaIdFarmacia(medicamento),
            mercadoId: slugParaIdFarmacia(farmacia),
            preco: valor,
            criadoEm: new Date().toISOString(),
            foto: foto.foto,
            captura: foto.captura,
            nota: null,
          },
          repo,
          {
            // sem base de preços de farmácia, não há mediana de referência:
            // a triagem pula a comparação de faixa e o preço vale depois da revisão
            precoDeReferencia: null,
            enviosDoUsuarioHoje: meus.filter((m) => m.usuarioId === usuarioId && new Date(m.criadoEm).toDateString() === hoje)
              .length,
          },
        ),
      )
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não consegui enviar. Tente de novo.')
    } finally {
      setEnviando(false)
    }
  }

  function novoEnvio() {
    setMedicamento('')
    setFarmacia('')
    setPreco('')
    setFoto(null)
    setAceito(false)
    setResultado(null)
    setErro(null)
  }

  return (
    <div className="space-y-8">
      <section className="relative isolate overflow-hidden rounded-3xl bg-farma-700 px-4 pb-24 pt-32 text-white sm:px-10 sm:pb-16 sm:pt-14">
        <FundoCarrossel vertical="medivel" />
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-farma-200">
          <BrandSymbol brand="medivel" size={28} mono />
          Medivel · farmácias de Cascavel/PR
        </p>
        <h1 className="mt-3 max-w-2xl text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Preço de remédio, sem pagar caro à toa
        </h1>
        <p className="mt-3 max-w-xl text-pretty text-base text-farma-100">
          Preços raspados dos sites das farmácias de Cascavel, com a data da coleta — e os preços que a
          comunidade envia fotografando a etiqueta.
        </p>
        {atualizacao && (
          <p className="mt-4 text-xs text-farma-200">última atualização: {formatarData(atualizacao)}</p>
        )}
      </section>

      {erroCarregar ? (
        <div role="alert" className="rounded-2xl border border-gray-200 bg-white p-6 text-center">
          <p className="text-sm text-gray-500">não deu pra carregar os preços das farmácias. confira a conexão.</p>
          <button
            onClick={() => {
              setErroCarregar(false)
              setTentativa((t) => t + 1)
            }}
            className={`mt-4 rounded-lg px-4 py-2 text-sm font-semibold ${MEDIVEL.botao}`}
          >
            tentar de novo
          </button>
        </div>
      ) : carregando && !resultadoBusca ? (
        <Carregando texto="buscando preços das farmácias..." />
      ) : total === 0 && !filtro.trim() && !farmaciaFiltro ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center">
          <p className="text-base font-semibold text-gray-900">Ainda não temos preços de farmácia</p>
          <p className="mt-1 text-sm text-gray-500">
            Os coletores dos sites das farmácias ainda estão sendo ligados. Enquanto isso, os preços
            chegam pelos envios da comunidade, no formulário abaixo — nenhum valor aqui é estimado.
          </p>
        </div>
      ) : (
        <section>
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-gray-900">{total.toLocaleString('pt-BR')} {total === 1 ? 'produto' : 'produtos'}</h2>
              <p className="text-xs text-gray-500">
                preços coletados: {porFarmacia.map((f) => `${f.farmacia} (${f.total.toLocaleString('pt-BR')})`).join(' · ')}
                {atualizacao ? ` · atualizado em ${formatarData(atualizacao)}` : ''}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                os preços são dos sites das farmácias. os botões Google Maps e Waze procuram a rede em Cascavel e
                mostram a loja mais perto de você.
              </p>
            </div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <input
                type="search"
                aria-label="buscar remédio"
                value={filtro}
                onChange={(e) => {
                  setFiltro(e.target.value)
                  setPagina(1)
                }}
                placeholder="buscar remédio ou marca..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-farma-500 focus:outline-none sm:w-64"
              />
              <select
                aria-label="filtrar por farmácia"
                value={farmaciaFiltro}
                onChange={(e) => {
                  setFarmaciaFiltro(e.target.value)
                  setPagina(1)
                }}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-farma-500 focus:outline-none"
              >
                <option value="">todas as farmácias</option>
                {porFarmacia.map((f) => (
                  <option key={f.farmacia} value={f.farmacia}>
                    {f.farmacia}
                  </option>
                ))}
              </select>
              <select
                aria-label="filtrar por categoria"
                value={categoriaFiltro}
                onChange={(e) => {
                  setCategoriaFiltro(e.target.value)
                  setPagina(1)
                }}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-farma-500 focus:outline-none"
              >
                <option value="">todas as categorias</option>
                {CATEGORIAS_FARMACIA.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {grupos.length === 0 ? (
            <p className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
              nada com esse nome por aqui. tente outro termo ou envie o preço pelo formulário abaixo.
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {grupos.map((g) => (
                  <CartaoDoRemedio key={g.chave} remedio={g} />
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={pagina <= 1}
                  onClick={() => setPagina((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-600 hover:border-farma-400 disabled:opacity-40"
                >
                  ← anterior
                </button>
                <p className="text-xs text-gray-500">
                  página {pagina} de {totalPaginas}
                  {carregando ? ' · buscando…' : ''}
                </p>
                <button
                  type="button"
                  disabled={pagina >= totalPaginas}
                  onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                  className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-600 hover:border-farma-400 disabled:opacity-40"
                >
                  próxima →
                </button>
              </div>
            </>
          )}
          <p className="mt-2 text-xs text-gray-500">
            só aparecem farmácias com coleta ativa. se uma farmácia não está na lista, é porque o site
            dela ainda não tem preços que dá pra coletar — e não porque o preço é igual ao das outras.
          </p>
        </section>
      )}

      {resultado ? (
        <section className="mx-auto max-w-xl space-y-4">
          <h2 className="text-xl font-bold text-gray-900">Envio registrado</h2>
          <div className="rounded-2xl border border-gray-200 bg-white p-5">
            <p className="font-semibold text-gray-900">{MENSAGEM_DO_STATUS[resultado.status]}</p>
            {resultado.motivos.length > 0 && (
              <ul className="mt-2 list-disc pl-5 text-sm text-gray-600">
                {resultado.motivos.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={novoEnvio} className={`rounded-lg px-4 py-2 text-sm font-semibold ${MEDIVEL.botao}`}>
              enviar outro preço
            </button>
            <Link
              to="/contribuicoes"
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-600 hover:border-farma-400"
            >
              ver meus envios
            </Link>
          </div>
        </section>
      ) : (
        <form onSubmit={enviar} className="mx-auto max-w-xl space-y-5">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Enviar um preço de farmácia</h2>
            <p className="mt-1 text-sm text-gray-500">
              Está na farmácia? Fotografe a etiqueta do remédio e ajude a montar a base de preços. O preço só
              vale depois da nossa revisão.
            </p>
          </div>

          <section className="space-y-2 rounded-2xl border border-gray-200 bg-white p-4">
            <h3 className="text-sm font-bold text-gray-900">1. Remédio</h3>
            <input
              value={medicamento}
              onChange={(e) => setMedicamento(e.target.value)}
              aria-label="nome do remédio"
              placeholder="ex: dipirona 500mg 20 comprimidos"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-farma-500 focus:outline-none"
            />
          </section>

          <section className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="farmacia" className="text-sm font-bold text-gray-900">2. Farmácia</label>
              <input
                id="farmacia"
                value={farmacia}
                onChange={(e) => setFarmacia(e.target.value)}
                placeholder="ex: nome da farmácia"
                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:border-farma-500 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="preco" className="text-sm font-bold text-gray-900">3. Preço na etiqueta</label>
              <input
                id="preco"
                value={preco}
                onChange={(e) => setPreco(e.target.value)}
                inputMode="decimal"
                placeholder="ex: 12,90"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-farma-500 focus:outline-none"
              />
              {valor > 0 && <p className="text-xs text-gray-400">{brl(valor)}</p>}
            </div>
          </section>

          <section className="space-y-2 rounded-2xl border border-gray-200 bg-white p-4">
            <h3 className="text-sm font-bold text-gray-900">4. Foto da etiqueta</h3>
            <p className="text-xs text-gray-400">
              Tire a foto aqui no app: a hora e a localização são gravadas na hora. Foto de galeria vai para revisão manual.
            </p>
            <CameraPreco onFoto={setFoto} />
          </section>

          <label className="flex items-start gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={aceito} onChange={(e) => setAceito(e.target.checked)} className="mt-1 accent-farma-600" />
            <span>Concordo em enviar a foto, a hora e a localização aproximada deste envio para validar o preço.</span>
          </label>

          {erro && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {erro}
            </p>
          )}

          <button
            type="submit"
            disabled={!prontoParaEnviar || enviando}
            className={`w-full rounded-xl py-3 text-sm font-semibold transition disabled:opacity-40 ${MEDIVEL.botao}`}
          >
            {enviando ? 'enviando…' : 'enviar preço'}
          </button>
          {!prontoParaEnviar && !enviando && <p className="text-center text-xs text-gray-400">falta: {faltam.join(' · ')}</p>}
        </form>
      )}
    </div>
  )
}
