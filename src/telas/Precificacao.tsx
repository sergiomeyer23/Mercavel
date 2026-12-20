'use client'

import { useMemo, useState } from 'react'
import { precoEfetivo, precosComClube } from '../calculos'
import ComDados from '../components/ComDados'
import { DetalheClube, SeloClube } from '../components/PrecoClube'
import { markets, pricesByProduct, products } from '../data'
import {
  alertaDeMargem,
  AVISO_ESTIMATIVA,
  faixaDeCustoConcorrente,
  margemLiquida,
  posicionamento,
  precoSugerido,
} from '../precificacao'
import { adicionarSalvo, LIMITE_SALVOS_GRATIS, validarSalvos } from '../precificacao-pagina'
import type { CalculoSalvo } from '../precificacao-pagina'
import type { Product } from '../types'
import { brl, mediaValores } from '../utils'
import { FaixaDeFoto } from '../components/FotosDaPagina'
import { FOTOS_POR_VERTICAL } from '../imagens'

const CHAVE_SALVOS = 'mercavel-precificacao-salvos'

// aceita vírgula como separador decimal; volta null quando não é número
function numero(texto: string): number | null {
  const n = Number(texto.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

function listarSalvos(): CalculoSalvo[] {
  try {
    return validarSalvos(JSON.parse(localStorage.getItem(CHAVE_SALVOS) ?? '[]'))
  } catch {
    return []
  }
}

function guardarSalvos(lista: CalculoSalvo[]) {
  try {
    localStorage.setItem(CHAVE_SALVOS, JSON.stringify(lista))
  } catch {
    // armazenamento cheio ou bloqueado: os cálculos somem quando a página fechar
  }
}

function novoId() {
  try {
    return crypto.randomUUID()
  } catch {
    return `salvo-${Date.now()}-${Math.random().toString(36).slice(2)}`
  }
}

const inputClasse =
  'w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-marca-500 focus:outline-none'
const rotuloClasse = 'mb-1 block text-sm font-medium text-gray-700'

function Campo({
  rotulo,
  value,
  aoMudar,
  prefixo,
  placeholder,
}: {
  rotulo: string
  value: string
  aoMudar: (v: string) => void
  prefixo?: string
  placeholder?: string
}) {
  return (
    <label className="block">
      <span className={rotuloClasse}>{rotulo}</span>
      <span className="relative block">
        <input
          type="text"
          inputMode="decimal"
          value={value}
          placeholder={placeholder}
          onChange={(e) => aoMudar(e.target.value)}
          className={inputClasse + (prefixo ? ' pl-8' : '')}
        />
        {prefixo && <span className="pointer-events-none absolute left-3 top-2 text-sm text-gray-400">{prefixo}</span>}
      </span>
    </label>
  )
}

// só a comparação usa a base de produtos e preços: ela vive dentro de ComDados,
// então a calculadora abre na hora e a base baixa em segundo plano
function ComparacaoRegional({ resultado }: { resultado: ReturnType<typeof precoSugerido> }) {
  const [buscaProduto, setBuscaProduto] = useState('')
  const [produtoComparado, setProdutoComparado] = useState<Product | null>(null)

  const sugestoes = useMemo(() => {
    const texto = buscaProduto.trim().toLowerCase()
    if (texto.length < 2) return []
    return products.filter((p) => p.name.toLowerCase().includes(texto)).slice(0, 8)
  }, [buscaProduto])

  // a referência é o que o cliente do concorrente paga de verdade: o preço de clube, quando existe.
  // não segue o filtro "ignorar preços de clube" da listagem, que é pra quem compra
  const precosComparados = produtoComparado ? precosComClube(pricesByProduct.get(produtoComparado.id)) : []
  const comClube = precosComparados.filter((p) => p.club)
  const comparacao =
    precosComparados.length > 0
      ? posicionamento(
          resultado.preco,
          precosComparados.map((p) => precoEfetivo(p)),
        )
      : null

  return (
    <div className="mt-4 border-t border-gray-100 pt-4">
      <label className="block">
        <span className={rotuloClasse}>Comparar com os preços da região (base Mercavel)</span>
        <input
          type="search"
          value={buscaProduto}
          onChange={(e) => {
            setBuscaProduto(e.target.value)
            setProdutoComparado(null)
          }}
          placeholder="digite o nome do produto..."
          className={inputClasse}
        />
      </label>
      {sugestoes.length > 0 && !produtoComparado && (
        <ul className="mt-1 divide-y divide-gray-100 rounded-lg border border-gray-200">
          {sugestoes.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setProdutoComparado(p)
                  setBuscaProduto(p.name)
                }}
                className="w-full px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-50"
              >
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {produtoComparado && comparacao && (
        <div className="mt-3 text-sm">
          <p className="text-gray-600">
            {produtoComparado.name}: média da região {brl(comparacao.media)} · menor preço{' '}
            {brl(comparacao.menor)} {precosComparados[0].club && <SeloClube clube={precosComparados[0].club} />}
          </p>
          {comClube.length > 0 && (
            <p role="note" className="mt-2 rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-xs text-violet-800">
              <strong>Referência com preço de clube.</strong> A média e o menor preço usam o valor que{' '}
              {comClube.map((p) => markets.find((m) => m.id === p.marketId)?.shortName ?? p.marketId).join(' e ')} cobra de quem é
              cadastrado no clube. Sem contar o clube, a média seria{' '}
              {brl(mediaValores(precosComparados.map((p) => p.price)) ?? 0)}.
            </p>
          )}
          <p className="mt-1 font-medium text-gray-900">
            {comparacao.posicao === 'abaixo'
              ? `Seu preço sugerido fica ${brl(Math.abs(comparacao.diferenca))} abaixo da média.`
              : comparacao.posicao === 'acima'
                ? `Seu preço sugerido fica ${brl(comparacao.diferenca)} acima da média.`
                : 'Seu preço sugerido é igual à média da região.'}
          </p>
          <ul className="mt-2 space-y-1">
            {precosComparados.map((p) => (
              <li key={p.marketId} className="flex justify-between gap-3 text-gray-600">
                <span>{markets.find((m) => m.id === p.marketId)?.shortName ?? p.marketId}</span>
                <div className="text-right font-medium text-gray-900">
                  {p.club && <SeloClube clube={p.club} />} {brl(precoEfetivo(p))}
                  {p.club && <DetalheClube clube={p.club} normal={p.price} />}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {produtoComparado && precosComparados.length === 0 && (
        <p className="mt-3 text-sm text-gray-500">Esse produto não tem preço na base no momento.</p>
      )}
    </div>
  )
}

export default function Precificacao() {
  // a calculadora já abre com o exemplo do módulo de precificação (custo 6,00 -> 8,96)
  const [nome, setNome] = useState('')
  const [custo, setCusto] = useState('6')
  const [impostos, setImpostos] = useState('8')
  const [despesas, setDespesas] = useState('15')
  const [lucro, setLucro] = useState('10')
  const [precoAtual, setPrecoAtual] = useState('')
  const [margemMinima, setMargemMinima] = useState('5')
  const [salvos, setSalvos] = useState<CalculoSalvo[]>(listarSalvos)
  const [limiteAtingido, setLimiteAtingido] = useState(false)

  const [precoPrateleira, setPrecoPrateleira] = useState('')
  const [impMin, setImpMin] = useState('5')
  const [impMax, setImpMax] = useState('10')
  const [despMin, setDespMin] = useState('10')
  const [despMax, setDespMax] = useState('15')
  const [margemMin, setMargemMin] = useState('5')
  const [margemMax, setMargemMax] = useState('10')

  const custoNum = numero(custo)
  const impostosNum = numero(impostos)
  const despesasNum = numero(despesas)
  const lucroNum = numero(lucro)
  const precoAtualNum = numero(precoAtual)
  const margemMinimaNum = numero(margemMinima)

  let resultado: ReturnType<typeof precoSugerido> | null = null
  let erroCalculadora: string | null = null
  if (custoNum === null || impostosNum === null || despesasNum === null || lucroNum === null) {
    erroCalculadora = 'preencha custo, impostos, despesas e lucro com números.'
  } else if (custoNum <= 0) {
    erroCalculadora = 'o custo precisa ser maior que zero.'
  } else {
    try {
      resultado = precoSugerido(custoNum, {
        impostos: impostosNum / 100,
        despesas: despesasNum / 100,
        lucro: lucroNum / 100,
      })
    } catch {
      erroCalculadora = 'impostos + despesas + lucro precisam somar menos de 100%.'
    }
  }

  const alerta =
    resultado && precoAtualNum !== null && precoAtualNum > 0 && margemMinimaNum !== null
      ? alertaDeMargem(precoAtualNum, custoNum ?? 0, (impostosNum ?? 0) / 100, (despesasNum ?? 0) / 100, margemMinimaNum / 100)
      : null
  const margemAtual =
    resultado && precoAtualNum !== null && precoAtualNum > 0
      ? margemLiquida(precoAtualNum, custoNum ?? 0, (impostosNum ?? 0) / 100, (despesasNum ?? 0) / 100)
      : null

  const precoPrateleiraNum = numero(precoPrateleira)
  let faixa: { min: number; max: number } | null = null
  let erroFaixa: string | null = null
  if (precoPrateleira.trim() !== '') {
    const mins = [impMin, despMin, margemMin].map(numero)
    const maxs = [impMax, despMax, margemMax].map(numero)
    if (precoPrateleiraNum === null || precoPrateleiraNum <= 0 || mins.some((v) => v === null) || maxs.some((v) => v === null)) {
      erroFaixa = 'preencha o preço e as faixas com números.'
    } else {
      try {
        faixa = faixaDeCustoConcorrente(precoPrateleiraNum, {
          impostos: { min: (mins[0] ?? 0) / 100, max: (maxs[0] ?? 0) / 100 },
          despesas: { min: (mins[1] ?? 0) / 100, max: (maxs[1] ?? 0) / 100 },
          margem: { min: (mins[2] ?? 0) / 100, max: (maxs[2] ?? 0) / 100 },
        })
      } catch {
        erroFaixa = 'as faixas precisam ter mínimo menor que o máximo e somar menos de 100%.'
      }
    }
  }

  function salvarCalculo() {
    if (!resultado) return
    const { lista, limiteAtingido: atingiu } = adicionarSalvo(salvos, {
      id: novoId(),
      nome: nome.trim() || 'sem nome',
      custo: resultado.custo,
      impostos: (impostosNum ?? 0) / 100,
      despesas: (despesasNum ?? 0) / 100,
      lucro: (lucroNum ?? 0) / 100,
      preco: resultado.preco,
      criadoEm: new Date().toISOString(),
    })
    setLimiteAtingido(atingiu)
    if (atingiu) return
    setSalvos(lista)
    guardarSalvos(lista)
  }

  function removerSalvo(id: string) {
    const lista = salvos.filter((s) => s.id !== id)
    setSalvos(lista)
    setLimiteAtingido(false)
    guardarSalvos(lista)
  }

  return (
    <div className="space-y-6">
      <FaixaDeFoto ids={FOTOS_POR_VERTICAL.mercavel} inicio={2} />
      <div>
        <h1 className="text-2xl font-extrabold text-gray-900">Precificação para lojistas</h1>
        <p className="mt-1 text-sm text-gray-600">
          Descubra por quanto vender cada produto: o preço que cobre o custo, os impostos e as despesas e ainda
          deixa o lucro que você quer. Tudo o que você digita aqui fica só no seu navegador, nada é enviado.
        </p>
      </div>

      <section className="rounded-2xl bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-bold text-gray-900">Calculadora de preço de venda</h2>
        <p className="mt-1 text-sm text-gray-600">
          Exemplo: custo R$ 6,00 com 8% de impostos, 15% de despesas e 10% de lucro dá R$ 8,96.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Campo rotulo="Produto (opcional)" value={nome} aoMudar={setNome} placeholder="ex.: arroz 5kg" />
          <Campo rotulo="Custo de aquisição" value={custo} aoMudar={setCusto} prefixo="R$" />
          <Campo rotulo="Impostos sobre a venda" value={impostos} aoMudar={setImpostos} prefixo="%" />
          <Campo rotulo="Despesas operacionais" value={despesas} aoMudar={setDespesas} prefixo="%" />
          <Campo rotulo="Lucro desejado" value={lucro} aoMudar={setLucro} prefixo="%" />
          <Campo rotulo="Preço atual de venda (opcional)" value={precoAtual} aoMudar={setPrecoAtual} prefixo="R$" />
          <Campo rotulo="Margem mínima aceitável" value={margemMinima} aoMudar={setMargemMinima} prefixo="%" />
        </div>

        {erroCalculadora && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {erroCalculadora}
          </p>
        )}

        {resultado && (
          <div className="mt-4">
            <p className="text-sm text-gray-600">Preço sugerido</p>
            <p className="text-3xl font-extrabold text-marca-700">{brl(resultado.preco)}</p>
            <dl className="mt-3 divide-y divide-gray-100 text-sm">
              {[
                { nome: 'Custo', valor: resultado.custo },
                { nome: `Impostos (${impostosNum ?? 0}%)`, valor: resultado.impostos },
                { nome: `Despesas (${despesasNum ?? 0}%)`, valor: resultado.despesas },
                { nome: `Lucro (${lucroNum ?? 0}%)`, valor: resultado.lucro },
              ].map((linha) => (
                <div key={linha.nome} className="flex items-center justify-between py-1.5">
                  <dt className="text-gray-600">{linha.nome}</dt>
                  <dd className="font-medium text-gray-900">
                    {brl(linha.valor)}{' '}
                    <span className="text-xs text-gray-400">
                      ({((linha.valor / resultado.preco) * 100).toFixed(1).replace('.', ',')}%)
                    </span>
                  </dd>
                </div>
              ))}
            </dl>

            {precoAtualNum !== null && precoAtualNum > 0 && margemAtual !== null && (
              <p
                role="alert"
                className={
                  'mt-3 rounded-lg px-3 py-2 text-sm ' +
                  (alerta === 'abaixo_do_custo'
                    ? 'bg-red-50 text-red-700'
                    : alerta === 'margem_baixa'
                      ? 'bg-amber-50 text-amber-800'
                      : 'bg-marca-50 text-marca-700')
                }
              >
                {alerta === 'abaixo_do_custo'
                  ? `Você está vendendo abaixo do custo: ${brl(precoAtualNum)} por um produto que custa ${brl(custoNum ?? 0)}.`
                  : alerta === 'margem_baixa'
                    ? `Margem líquida de ${(margemAtual * 100).toFixed(1).replace('.', ',')}% no preço atual — abaixo do mínimo de ${margemMinimaNum ?? 0}%.`
                    : `Margem líquida de ${(margemAtual * 100).toFixed(1).replace('.', ',')}% no preço atual — acima do mínimo.`}
              </p>
            )}

            <ComDados>
              <ComparacaoRegional resultado={resultado} />
            </ComDados>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={salvarCalculo}
                disabled={salvos.length >= LIMITE_SALVOS_GRATIS}
                className="rounded-lg bg-marca-600 px-4 py-2 text-sm font-semibold text-white hover:bg-marca-700 disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                Salvar este cálculo
              </button>
              {limiteAtingido && (
                <p className="text-sm text-gray-600">
                  Plano gratuito: até {LIMITE_SALVOS_GRATIS} cálculos salvos neste navegador. Apague um para salvar
                  outro.
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {salvos.length > 0 && (
        <section className="rounded-2xl bg-white p-4 shadow-sm sm:p-5">
          <h2 className="text-lg font-bold text-gray-900">Meus cálculos salvos</h2>
          <p className="mt-1 text-sm text-gray-600">Só neste navegador — nada é enviado para o Mercavel.</p>
          <ul className="mt-3 divide-y divide-gray-100">
            {salvos.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div>
                  <p className="font-medium text-gray-900">{s.nome}</p>
                  <p className="text-gray-600">
                    custo {brl(s.custo)} → preço {brl(s.preco)} ·{' '}
                    {new Date(s.criadoEm).toLocaleDateString('pt-BR')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removerSalvo(s.id)}
                  aria-label={`apagar cálculo de ${s.nome}`}
                  className="rounded-lg border border-gray-300 px-2 py-1 text-sm text-gray-600 hover:bg-gray-50"
                >
                  apagar
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="rounded-2xl bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-bold text-gray-900">Quanto custa para o concorrente?</h2>
        <p className="mt-1 text-sm text-gray-600">
          A partir do preço de prateleira dele, uma faixa de custo provável — nunca um número exato.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Campo
            rotulo="Preço de prateleira do concorrente"
            value={precoPrateleira}
            aoMudar={setPrecoPrateleira}
            prefixo="R$"
          />
          <div className="grid grid-cols-2 gap-3">
            <Campo rotulo="Impostos: de" value={impMin} aoMudar={setImpMin} prefixo="%" />
            <Campo rotulo="Impostos: até" value={impMax} aoMudar={setImpMax} prefixo="%" />
            <Campo rotulo="Despesas: de" value={despMin} aoMudar={setDespMin} prefixo="%" />
            <Campo rotulo="Despesas: até" value={despMax} aoMudar={setDespMax} prefixo="%" />
            <Campo rotulo="Margem: de" value={margemMin} aoMudar={setMargemMin} prefixo="%" />
            <Campo rotulo="Margem: até" value={margemMax} aoMudar={setMargemMax} prefixo="%" />
          </div>
        </div>
        {erroFaixa && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {erroFaixa}
          </p>
        )}
        {faixa && (
          <p className="mt-4 text-sm text-gray-900">
            O custo dele deve estar entre <strong>{brl(faixa.min)}</strong> e <strong>{brl(faixa.max)}</strong>.
          </p>
        )}
        {faixa && <p className="mt-1 text-xs text-gray-500">{AVISO_ESTIMATIVA}</p>}
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm sm:p-5">
        <h2 className="text-lg font-bold text-gray-900">Planos</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-gray-200 p-4">
            <p className="font-bold text-gray-900">Grátis</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-600">
              <li>Comparador público de preços</li>
              <li>Calculadora desta página</li>
              <li>Comparação com os preços da região</li>
              <li>Até {LIMITE_SALVOS_GRATIS} cálculos salvos neste navegador</li>
            </ul>
          </div>
          <div className="rounded-xl border border-gray-200 p-4">
            <p className="font-bold text-gray-900">Pago — em breve</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-gray-600">
              <li>Precificação de todo o mix</li>
              <li>Alertas de margem</li>
              <li>Importação do custo pela nota fiscal</li>
              <li>Login por lojista, com custos e margens privados</li>
            </ul>
          </div>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          A área do lojista com login ainda está em construção. Enquanto isso, os cálculos desta página ficam só no
          seu navegador e nunca vão para o site.
        </p>
      </section>
    </div>
  )
}
