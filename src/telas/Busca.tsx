'use client'

import { useEffect, useState } from 'react'
import { Link, useSearchParams } from '../navegacao'
import { carregarPostos, categories, postos, products } from '../data'
import CarnesPorKg from '../components/CarnesPorKg'
import Chip from '../components/Chip'
import EscanearCodigo from '../components/EscanearCodigo'
import GradeProdutos from '../components/GradeProdutos'
import LinksDoPosto from '../components/LinksDoPosto'
import LogoMarca from '../components/LogoMarca'
import { marcaDaFarmacia, marcaDoPosto } from '../marcas'
import { casaNoNome, cortesDaBusca, cortesNoModo } from '../carnes'
import { buscarCombustiveis, maisBaratoDeCadaCombustivel, vistaDaBusca } from '../busca-unificada'
import type { Vista } from '../busca-unificada'
import { lojaDaFarmacia } from '../farmacia'
import type { PrecoFarmacia } from '../farmacia'
import { unidadeDoCombustivel } from '../postos'
import { brl, precosDoProduto, precosDoProdutoComClube, semAcento } from '../utils'
import { precoEfetivo } from '../calculos'
import { FiltroClube } from '../components/PrecoClube'
import { useModoClube } from '../modo-clube'
import { FaixaDasVerticais } from '../components/FotosDaPagina'

type Ordem = 'relevancia' | 'menor' | 'nome'

// quantos itens cada vertical mostra na aba "tudo"; nas abas próprias mostra mais
const RESUMO = 8
const RESUMO_COMBUSTIVEL = 6
const RESUMO_REMEDIO = 4
const RESUMO_CARNES = 6
const COMPLETO_COMBUSTIVEL = 40
const COMPLETO_REMEDIO = 24

// data ISO (AAAA-MM-DD) -> DD/MM/AAAA, sem fuso: a data da coleta é um dia, não um instante
function formatarData(iso: string) {
  const [ano, mes, dia] = iso.slice(0, 10).split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : iso
}

interface RespostaFarmacia {
  itens: PrecoFarmacia[]
  total: number
}

export default function Busca() {
  const [params, setParams] = useSearchParams()
  // limite de tamanho: uma URL gigante não deve travar o filtro
  const q = (params.get('q') ?? '').slice(0, 80)
  const vista = vistaDaBusca(q, params.get('v'))
  const categoria = params.get('cat') ?? 'todas'
  const ordemDaUrl = params.get('ordem')
  const ordem: Ordem = ordemDaUrl === 'menor' || ordemDaUrl === 'nome' ? ordemDaUrl : 'relevancia'

  // atualiza só um parâmetro e mantém o resto na URL (dá pra compartilhar a busca)
  function mudar(chave: string, valor: string, padrao: string) {
    const novo = new URLSearchParams(params)
    if (valor === padrao) novo.delete(chave)
    else novo.set(chave, valor)
    setParams(novo, { replace: true })
  }

  // ---------- Mercavel: todas as palavras precisam aparecer (em qualquer ordem) ----------
  const palavras = semAcento(q.trim()).split(/\s+/).filter(Boolean)
  const [modoClube, setModoClube] = useModoClube()
  // carne vendida por quilo fica fora da base de produtos (cada mercado tem a sua peça): vem agrupada por corte
  const cortesDoNome = cortesDaBusca(q)
  const doNome = products.filter((p) => {
    const texto = semAcento(`${p.name} ${p.brand}`)
    return palavras.every((w) => casaNoNome(texto, w, cortesDoNome.length > 0))
  })
  const carnes = categoria === 'todas' || categoria === 'cat-carnes' ? cortesNoModo(cortesDoNome, modoClube) : []
  // "só preços de clube" tira da lista o produto que não tem nenhum
  const achados = modoClube === 'so-clube' ? doNome.filter((p) => precosDoProdutoComClube(p.id, modoClube).length > 0) : doNome
  const filtrados = (categoria === 'todas' ? achados : achados.filter((p) => p.categoryId === categoria)).map((p) => {
    const ps = precosDoProdutoComClube(p.id, modoClube)
    return { produto: p, menor: ps[0] ? precoEfetivo(ps[0], modoClube) : null, n: precosDoProduto(p.id).length }
  })
  // produtos sem preço sempre vão pro fim da lista
  filtrados.sort((a, b) => {
    if ((a.menor === null) !== (b.menor === null)) return a.menor === null ? 1 : -1
    if (ordem === 'menor') return (a.menor ?? 0) - (b.menor ?? 0)
    if (ordem === 'relevancia' && a.n !== b.n) return b.n - a.n
    if (ordem === 'nome') return a.produto.name.localeCompare(b.produto.name, 'pt-BR')
    return 0
  })
  const catsDoResultado = [...new Set(achados.map((p) => p.categoryId))]

  // ---------- Bombavel: a base de postos é pequena e baixada à parte ----------
  const [postosProntos, setPostosProntos] = useState(false)
  useEffect(() => {
    let ativo = true
    carregarPostos().then(
      () => ativo && setPostosProntos(true),
      () => undefined, // sem a base de postos a aba só fica sem resultados
    )
    return () => {
      ativo = false
    }
  }, [])
  // `postos` é preenchido quando a base chega (postosProntos): lido direto, sem useMemo, pra o resultado
  // sempre acompanhar a base atual (a lista de postos é pequena, o custo por renderização é desprezível)
  const combustiveis = postosProntos && q.trim() ? buscarCombustiveis(postos, q) : []

  // ---------- Medivel: a base tem 74 mil preços, então vem da API, só o que cabe na tela ----------
  const [farmacia, setFarmacia] = useState<RespostaFarmacia | null>(null)
  // guarda de qual consulta (termo + quantidade) veio a falha: ao mudar a consulta, o erro deixa de valer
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
  const resumido = vista === 'todas'

  function abas() {
    const itens: { id: Vista; texto: string }[] = [
      { id: 'todas', texto: 'tudo' },
      { id: 'mercavel', texto: `supermercados (${(achados.length + carnes.length).toLocaleString('pt-BR')})` },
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
        {q.trim() && abas()}
      </div>
      {!q.trim() && <FaixaDasVerticais />}

      {mostrarMercavel && (
        <section className="space-y-4" aria-labelledby="busca-mercavel">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="busca-mercavel" className="text-lg font-bold text-marca-700">
              Supermercados
            </h2>
            <p className="text-sm text-gray-500">
              {carnes.length > 0 && `${carnes.length} ${carnes.length === 1 ? 'corte' : 'cortes'} de carne${achados.length > 0 ? ' · ' : ''}`}
              {(achados.length > 0 || carnes.length === 0) && `${achados.length} produtos encontrados`}
            </p>
          </div>

          <FiltroClube modo={modoClube} onMudar={setModoClube} />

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
                {catsDoResultado.map((id) => {
                  const cat = categories.find((c) => c.id === id)
                  if (!cat) return null
                  const qtd = achados.filter((p) => p.categoryId === id).length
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
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center">
              <p className="text-sm text-gray-500">
                {doNome.length > 0
                  ? 'Nenhum desses produtos tem preço de clube publicado agora.'
                  : 'Nenhum produto de supermercado com esse nome.'}
              </p>
              {!resumido && (
                <Link to="/categorias" className="mt-3 inline-block text-sm font-semibold text-marca-700 hover:underline">
                  ver categorias
                </Link>
              )}
            </div>
          ) : (
            <>
              <GradeProdutos produtos={(resumido ? filtrados.slice(0, RESUMO) : filtrados).map((f) => f.produto)} />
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
            <p role="status" className="text-sm text-gray-500">carregando preços dos postos...</p>
          ) : combustiveis.length === 0 ? (
            <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">
              Nenhum combustível ou posto com esse nome. Tente &quot;gasolina&quot;, &quot;etanol&quot;, &quot;diesel&quot; ou o nome de um posto.
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(resumido ? maisBaratoDeCadaCombustivel(combustiveis).slice(0, RESUMO_COMBUSTIVEL) : combustiveis.slice(0, COMPLETO_COMBUSTIVEL)).map(
                  (p) => (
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
                  ),
                )}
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
            <p role="status" className="text-sm text-gray-500">buscando preços das farmácias...</p>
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
