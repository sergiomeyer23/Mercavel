'use client'

import { useEffect, useMemo, useState } from 'react'
import { buscarCombustiveis, maisBaratoDeCadaCombustivel, vistaDaBusca } from '../busca-unificada'
import type { Vista } from '../busca-unificada'
import { cortesDaBusca, cortesNoModo } from '../carnes'
import CarnesPorKg from '../components/CarnesPorKg'
import CartaoProdutoIndice from '../components/CartaoProdutoIndice'
import Chip from '../components/Chip'
import { Carregando } from '../components/ComDados'
import EscanearCodigo from '../components/EscanearCodigo'
import { FaixaDasVerticais } from '../components/FotosDaPagina'
import { BotaoMais, useLimite } from '../components/GradeProdutos'
import LinksDoPosto from '../components/LinksDoPosto'
import LogoMarca from '../components/LogoMarca'
import { FiltroClube } from '../components/PrecoClube'
import { carregarPostos, categories, postos } from '../data'
import { lojaDaFarmacia } from '../farmacia'
import type { PrecoFarmacia } from '../farmacia'
import { gerarUuid } from '../gondola/armazenamento'
import { sugerirSetor, sugerirUnidade } from '../gondola/setores'
import { atualizarListaNoStore } from '../gondola/store'
import { LIMITES_COMPRA } from '../gondola/tipos'
import {
  assinarAtualizacoesIndice,
  buscarNoIndice,
  carregarIndiceBusca,
  obterIndiceEmMemoria,
} from '../indice-busca'
import type { EstadoCarregamentoIndice, OrdemBusca } from '../indice-busca'
import { marcaDaFarmacia, marcaDoPosto } from '../marcas'
import { useHoje, useModoClube } from '../modo-clube'
import { Link, useSearchParams } from '../navegacao'
import { unidadeDoCombustivel } from '../postos'
import { brl, dia } from '../utils'

// quantos itens cada vertical mostra na aba "tudo"; nas abas próprias mostra mais
const RESUMO = 8
const RESUMO_COMBUSTIVEL = 6
const RESUMO_REMEDIO = 4
const RESUMO_CARNES = 6
const COMPLETO_COMBUSTIVEL = 40
const COMPLETO_REMEDIO = 24

function formatarData(iso: string) {
  const [ano, mes, d] = iso.slice(0, 10).split('-')
  return ano && mes && d ? `${d}/${mes}/${ano}` : iso
}

interface RespostaFarmacia {
  itens: PrecoFarmacia[]
  total: number
}

export default function BuscaLeve() {
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') ?? '').slice(0, 80)
  const vista = vistaDaBusca(q, params.get('v'))
  const categoria = params.get('cat') ?? 'todas'
  const ordemDaUrl = params.get('ordem')
  const ordem: OrdemBusca = ordemDaUrl === 'menor' || ordemDaUrl === 'nome' ? ordemDaUrl : 'relevancia'

  const [modoClube, setModoClube] = useModoClube()
  const hoje = useHoje()

  const [estadoIndice, setEstadoIndice] = useState<EstadoCarregamentoIndice | null>(() => obterIndiceEmMemoria())
  const [erroIndice, setErroIndice] = useState(false)
  const [tentativaIndice, setTentativaIndice] = useState(0)
  const [itemLivreAdicionado, setItemLivreAdicionado] = useState<string | null>(null)

  useEffect(() => {
    const cancelarAssinatura = assinarAtualizacoesIndice((novo) => {
      setEstadoIndice(novo)
      setErroIndice(false)
    })
    let ativo = true
    if (!obterIndiceEmMemoria()) {
      carregarIndiceBusca().then(
        (res) => {
          if (ativo) {
            setEstadoIndice(res)
            setErroIndice(false)
          }
        },
        () => {
          if (ativo) setErroIndice(true)
        },
      )
    }
    return () => {
      ativo = false
      cancelarAssinatura()
    }
  }, [tentativaIndice])

  function mudar(chave: string, valor: string, padrao: string) {
    const novo = new URLSearchParams(params)
    if (valor === padrao) novo.delete(chave)
    else novo.set(chave, valor)
    setParams(novo, { replace: true })
  }

  function adicionarItemLivreNaLista(termoBruto: string) {
    const nome = termoBruto.trim().slice(0, LIMITES_COMPRA.maxNomeItem)
    if (!nome) return
    const setor = sugerirSetor(nome)
    const unidade = sugerirUnidade(nome) ?? 'un'
    atualizarListaNoStore((atual) => [
      {
        id: gerarUuid(),
        nome,
        quantidade: 1,
        unidade,
        setor,
        pego: false,
        precoGondola: null,
        modoPreco: 'unitario',
      },
      ...atual,
    ])
    setItemLivreAdicionado(nome)
  }

  // ---------- Mercavel via índice compacto ----------
  const cortesDoNome = useMemo(() => cortesDaBusca(q), [q])
  const carnes = useMemo(
    () => (categoria === 'todas' || categoria === 'cat-carnes' ? cortesNoModo(cortesDoNome, modoClube) : []),
    [categoria, cortesDoNome, modoClube],
  )

  const resultado = useMemo(() => {
    if (!estadoIndice) return null
    return buscarNoIndice(estadoIndice.indice, {
      q,
      modoClube,
      categoria,
      ordem,
      hoje,
    })
  }, [estadoIndice, q, modoClube, categoria, ordem, hoje])

  const filtrados = resultado?.filtrados ?? []
  const achados = resultado?.achados ?? []
  const resumido = vista === 'todas'
  const listaExibida = resumido ? filtrados.slice(0, RESUMO) : filtrados
  const { visiveis, restam, maisUm } = useLimite(
    listaExibida,
    `${q}|${categoria}|${ordem}|${modoClube}|${listaExibida.length}|${listaExibida[0]?.item.id ?? ''}`,
  )

  // ---------- Bombavel: base de postos pequena e sob demanda ----------
  const [postosProntos, setPostosProntos] = useState(false)
  useEffect(() => {
    let ativo = true
    carregarPostos().then(
      () => ativo && setPostosProntos(true),
      () => undefined,
    )
    return () => {
      ativo = false
    }
  }, [])
  const combustiveis = postosProntos && q.trim() ? buscarCombustiveis(postos, q) : []

  // ---------- Medivel: API no servidor ----------
  const [farmacia, setFarmacia] = useState<RespostaFarmacia | null>(null)
  const [consultaComErro, setConsultaComErro] = useState<string | null>(null)
  const quantosRemedios = vista === 'medivel' ? COMPLETO_REMEDIO : RESUMO_REMEDIO
  const consultaAtual = `${q}|${quantosRemedios}`
  const erroFarmacia = consultaComErro === consultaAtual
  useEffect(() => {
    if (!q.trim()) return
    let ativo = true
    const consulta = new URLSearchParams({ q, perPage: String(quantosRemedios) })
    fetch(`/api/medivel-precos?${consulta}`)
      .then((r) => {
        if (!r.ok) throw new Error('falha na busca')
        return r.json()
      })
      .then((dados: RespostaFarmacia) => ativo && setFarmacia(dados))
      .catch(() => ativo && setConsultaComErro(`${q}|${quantosRemedios}`))
    return () => {
      ativo = false
    }
  }, [q, quantosRemedios])
  const remedios = q.trim() ? farmacia : null

  const mostrarMercavel = vista === 'todas' || vista === 'mercavel'
  const mostrarBomba = vista === 'todas' || vista === 'bombavel'
  const mostrarMedivel = vista === 'todas' || vista === 'medivel'

  const termoLimpo = q.trim()
  const jaAdicionouEsteTermo = termoLimpo.length > 0 && itemLivreAdicionado === termoLimpo.slice(0, LIMITES_COMPRA.maxNomeItem)

  function abas() {
    const qtdMercavel = estadoIndice ? (achados.length + carnes.length).toLocaleString('pt-BR') : '…'
    const itens: { id: Vista; texto: string }[] = [
      { id: 'todas', texto: 'tudo' },
      { id: 'mercavel', texto: `supermercados (${qtdMercavel})` },
      { id: 'bombavel', texto: `combustíveis (${combustiveis.length.toLocaleString('pt-BR')})` },
      { id: 'medivel', texto: `remédios (${remedios ? remedios.total.toLocaleString('pt-BR') : '…'})` },
    ]
    return (
      <div className="flex flex-wrap gap-2" role="group" aria-label="filtrar resultados por vertical">
        {itens.map((i) => (
          <Chip key={i.id} onClick={() => mudar('v', i.id, 'todas')} ativo={vista === i.id}>
            {i.texto}
          </Chip>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-bold text-gray-900">{q ? `Resultados pra "${q}"` : 'Todos os produtos'}</h1>
        {termoLimpo && abas()}
      </div>
      {!termoLimpo && <FaixaDasVerticais />}

      {mostrarMercavel && (
        <section className="space-y-4" aria-labelledby="busca-mercavel">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 id="busca-mercavel" className="text-lg font-bold text-marca-700">
                Supermercados
              </h2>
              {estadoIndice && (
                <p className="text-xs text-gray-500" data-base-gerado-em={estadoIndice.indice.geradoEm}>
                  Base de {dia(estadoIndice.indice.geradoEm)}
                  {estadoIndice.origem === 'cache'
                    ? estadoIndice.revalidando
                      ? ' · em cache, conferindo atualização…'
                      : ' · em cache'
                    : ''}
                </p>
              )}
            </div>
            {estadoIndice && (
              <p className="text-sm text-gray-500">
                {carnes.length > 0 &&
                  `${carnes.length} ${carnes.length === 1 ? 'corte' : 'cortes'} de carne${achados.length > 0 ? ' · ' : ''}`}
                {(achados.length > 0 || carnes.length === 0) && `${achados.length} produtos encontrados`}
              </p>
            )}
          </div>

          {erroIndice ? (
            <div role="alert" className="rounded-xl border border-amber-200 bg-white p-8 text-center">
              <p className="text-sm text-gray-700">
                Não deu pra carregar o índice de busca agora. Confira a conexão e tente de novo.
              </p>
              <button
                type="button"
                onClick={() => {
                  setErroIndice(false)
                  setTentativaIndice((t) => t + 1)
                }}
                className="mt-4 min-h-[44px] rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700"
              >
                Tentar de novo
              </button>
            </div>
          ) : !estadoIndice ? (
            <Carregando texto="carregando busca..." />
          ) : (
            <>
              <FiltroClube modo={modoClube} onMudar={setModoClube} disponivel={estadoIndice.indice.temClube} />

              {!resumido && (
                <>
                  <EscanearCodigo />

                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <label htmlFor="ordem">ordenar por</label>
                    <select
                      id="ordem"
                      value={ordem}
                      onChange={(e) => mudar('ordem', e.target.value, 'relevancia')}
                      className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-sm"
                    >
                      <option value="relevancia">relevância</option>
                      <option value="menor">menor preço</option>
                      <option value="nome">nome (A-Z)</option>
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Chip onClick={() => mudar('cat', 'todas', 'todas')} ativo={categoria === 'todas'}>
                      todas ({achados.length})
                    </Chip>
                    {(resultado?.categoriasDoResultado ?? []).map(({ id, qtd }) => {
                      const cat = categories.find((c) => c.id === id)
                      if (!cat) return null
                      return (
                        <Chip key={id} onClick={() => mudar('cat', id, 'todas')} ativo={categoria === id}>
                          {cat.name} ({qtd})
                        </Chip>
                      )
                    })}
                  </div>
                </>
              )}

              {carnes.length > 0 && (
                <>
                  <CarnesPorKg cortes={resumido ? carnes.slice(0, RESUMO_CARNES) : carnes} modo={modoClube} />
                  {resumido && carnes.length > RESUMO_CARNES && (
                    <button
                      type="button"
                      onClick={() => mudar('v', 'mercavel', 'todas')}
                      className="text-sm font-semibold text-marca-700 hover:underline"
                    >
                      ver os {carnes.length} cortes de carne →
                    </button>
                  )}
                  {filtrados.length > 0 && <h3 className="pt-2 text-base font-bold text-gray-900">Produtos embalados</h3>}
                </>
              )}

              {filtrados.length === 0 && carnes.length > 0 ? null : filtrados.length === 0 ? (
                <div className="space-y-3 rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center">
                  <p className="text-sm text-gray-600">
                    {(resultado?.totalPorNome ?? 0) > 0
                      ? 'Nenhum desses produtos tem preço de clube publicado agora.'
                      : 'Nenhum produto de supermercado com esse nome.'}
                  </p>
                  {termoLimpo && (
                    <div className="flex flex-col items-center gap-2 pt-1">
                      {jaAdicionouEsteTermo ? (
                        <p role="status" className="text-sm font-semibold text-marca-700">
                          &ldquo;{termoLimpo}&rdquo; adicionado como item livre na sua lista.{' '}
                          <Link to="/lista" className="underline">
                            Abrir lista
                          </Link>
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() => adicionarItemLivreNaLista(termoLimpo)}
                          className="min-h-[44px] rounded-xl bg-marca-500 px-4 py-2 text-sm font-bold text-tinta-900 hover:bg-marca-400"
                        >
                          + Adicionar &ldquo;{termoLimpo}&rdquo; como item livre na lista
                        </button>
                      )}
                    </div>
                  )}
                  {!resumido && (
                    <Link to="/categorias" className="inline-block text-sm font-semibold text-marca-700 hover:underline">
                      ver categorias
                    </Link>
                  )}
                </div>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {visiveis.map(({ item, exibicao }) => (
                      <CartaoProdutoIndice key={item.id} item={item} exibicao={exibicao} />
                    ))}
                  </div>
                  {!resumido && <BotaoMais restam={restam} onClick={maisUm} />}
                  {resumido && filtrados.length > RESUMO && (
                    <button
                      type="button"
                      onClick={() => mudar('v', 'mercavel', 'todas')}
                      className="text-sm font-semibold text-marca-700 hover:underline"
                    >
                      ver todos os {filtrados.length} produtos →
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </section>
      )}

      {mostrarBomba && (
        <section className="space-y-3" aria-labelledby="busca-bombavel">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="busca-bombavel" className="text-lg font-bold text-bomba-700">
              Combustíveis
            </h2>
            <p className="text-sm text-gray-500">{combustiveis.length} preços encontrados</p>
          </div>
          {!postosProntos ? (
            <p role="status" className="text-sm text-gray-500">
              carregando preços dos postos...
            </p>
          ) : combustiveis.length === 0 ? (
            <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">
              Nenhum combustível ou posto com esse nome. Tente &quot;gasolina&quot;, &quot;etanol&quot;, &quot;diesel&quot; ou o nome de um posto.
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(resumido
                  ? maisBaratoDeCadaCombustivel(combustiveis).slice(0, RESUMO_COMBUSTIVEL)
                  : combustiveis.slice(0, COMPLETO_COMBUSTIVEL)
                ).map((p) => (
                  <div key={`${p.nome}@@${p.endereco}@@${p.combustivel}`} className="rounded-2xl border border-bomba-200 bg-white p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-bomba-700">{p.combustivel}</p>
                    <p className="mt-1 text-xl font-bold text-gray-900">
                      {brl(p.preco)}
                      <span className="ml-1 text-sm font-normal text-gray-500">/ {unidadeDoCombustivel(p.combustivel)}</span>
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <LogoMarca marca={marcaDoPosto(p.bandeira)} />
                      <p className="min-w-0 text-sm text-gray-600">
                        {p.nome}
                        {p.bairro ? ` · ${p.bairro}` : ''}
                      </p>
                    </div>
                    <p className="text-xs text-gray-400">coletado em {formatarData(p.dataColeta)}</p>
                    <LinksDoPosto posto={p} />
                  </div>
                ))}
              </div>
              {resumido ? (
                <button
                  type="button"
                  onClick={() => mudar('v', 'bombavel', 'todas')}
                  className="text-sm font-semibold text-bomba-700 hover:underline"
                >
                  ver os {combustiveis.length} preços →
                </button>
              ) : (
                <Link to="/bomba" className="text-sm font-semibold text-bomba-700 hover:underline">
                  abrir o Bombavel, com o comparativo com a média →
                </Link>
              )}
            </>
          )}
        </section>
      )}

      {mostrarMedivel && (
        <section className="space-y-3" aria-labelledby="busca-medivel">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="busca-medivel" className="text-lg font-bold text-farma-700">
              Remédios
            </h2>
            <p className="text-sm text-gray-500">
              {remedios ? `${remedios.total.toLocaleString('pt-BR')} preços encontrados` : 'buscando...'}
            </p>
          </div>
          {erroFarmacia ? (
            <p role="alert" className="text-sm text-gray-500">
              não deu pra buscar os remédios agora. tente de novo em instantes.
            </p>
          ) : !remedios ? (
            <p role="status" className="text-sm text-gray-500">
              buscando preços das farmácias...
            </p>
          ) : remedios.itens.length === 0 ? (
            <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">
              Nenhum remédio com esse nome nas farmácias monitoradas.
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {remedios.itens.map((p) => (
                  <div key={`${p.ean || p.nome}-${p.farmacia}-${p.dataColeta}`} className="rounded-2xl border border-farma-200 bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-gray-900">{p.nome}</p>
                        <p className="text-xs text-gray-500">{[p.marca, p.farmacia].filter(Boolean).join(' · ')}</p>
                      </div>
                      <LogoMarca marca={marcaDaFarmacia(p.farmacia)} />
                    </div>
                    <p className="mt-2 text-lg font-bold text-gray-900">{brl(p.preco)}</p>
                    <p className="text-xs text-gray-400">coletado em {formatarData(p.dataColeta)}</p>
                    <LinksDoPosto posto={lojaDaFarmacia(p.farmacia)} cor="farma" />
                  </div>
                ))}
              </div>
              {resumido && remedios.total > RESUMO_REMEDIO ? (
                <button
                  type="button"
                  onClick={() => mudar('v', 'medivel', 'todas')}
                  className="text-sm font-semibold text-farma-700 hover:underline"
                >
                  ver os {remedios.total.toLocaleString('pt-BR')} preços →
                </button>
              ) : (
                !resumido && (
                  <Link to={`/medivel?q=${encodeURIComponent(q)}`} className="text-sm font-semibold text-farma-700 hover:underline">
                    abrir o Medivel, com todas as páginas e filtro por farmácia →
                  </Link>
                )
              )}
            </>
          )}
        </section>
      )}
    </div>
  )
}
