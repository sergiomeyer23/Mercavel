import { useEffect, useState } from 'react'
import { CATEGORIAS_COM_TABELA, tabelaNutricionalDe, type TabelaNutricional } from '../nutricao'

const COR_DA_NOTA: Record<string, string> = {
  a: 'bg-green-700 text-white',
  b: 'bg-green-500 text-white',
  c: 'bg-yellow-400 text-gray-900',
  d: 'bg-orange-500 text-white',
  e: 'bg-red-600 text-white',
}

const formatar = (valor: number) => valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 })

// Tabela nutricional do Open Food Facts, buscada pelo código de barras quando a página abre.
// Sem EAN, fora das categorias de comida, ou sem dados lá, não mostra nada — nunca inventa valor.
export default function TabelaNutricional({ ean, categoria }: { ean: string | null; categoria: string }) {
  // a key reinicia o componente quando o produto (ou a categoria) muda
  return <TabelaDoProduto key={`${ean}|${categoria}`} ean={ean} categoria={categoria} />
}

function TabelaDoProduto({ ean, categoria }: { ean: string | null; categoria: string }) {
  const [tabela, setTabela] = useState<TabelaNutricional | null>(null)
  const [carregando, setCarregando] = useState(Boolean(ean) && CATEGORIAS_COM_TABELA.has(categoria))

  useEffect(() => {
    if (!ean || !CATEGORIAS_COM_TABELA.has(categoria)) return
    let vivo = true
    fetch(`https://world.openfoodfacts.org/api/v0/product/${ean}.json`)
      .then((resposta) => resposta.json())
      .then((resposta) => {
        if (vivo) setTabela(tabelaNutricionalDe(resposta, ean))
      })
      .catch(() => {})
      .finally(() => {
        if (vivo) setCarregando(false)
      })
    return () => {
      vivo = false
    }
  }, [ean, categoria])

  if (!ean || !CATEGORIAS_COM_TABELA.has(categoria)) return null
  if (carregando) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <p className="text-sm text-gray-400">buscando tabela nutricional…</p>
      </div>
    )
  }
  if (!tabela) return null

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-bold text-gray-900">Tabela nutricional</h2>
        {tabela.nota && (
          <span className={`rounded-md px-2 py-0.5 text-xs font-bold uppercase ${COR_DA_NOTA[tabela.nota]}`}>
            Nutri-Score {tabela.nota}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-gray-400">valores por 100 g ou 100 ml · fonte: Open Food Facts</p>
      <dl className="mt-3 divide-y divide-gray-100 text-sm">
        {tabela.nutrientes.map((n) => (
          <div key={n.rotulo} className="flex justify-between py-1.5">
            <dt className="text-gray-500">{n.rotulo}</dt>
            <dd className="font-semibold text-gray-800">
              {formatar(n.valor)} {n.unidade}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-gray-400">
        dados do{' '}
        <a href={tabela.urlFonte} target="_blank" rel="noreferrer" className="hover:text-marca-700 hover:underline">
          Open Food Facts
        </a>{' '}
        — podem divergir do rótulo; confira a embalagem.
      </p>
    </div>
  )
}
