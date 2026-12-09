// Página de um combustível (gasolina, etanol, gás de cozinha): ranking real dos postos da pesquisa da ANP.
// É renderizada no build, no servidor; o navegador recebe a página pronta.
import Link from 'next/link'
import CompartilharAchado from '../components/CompartilharAchado'
import LogoMarca from '../components/LogoMarca'
import { linkAchadoCombustivel } from '../compartilhar'
import { marcaDoPosto } from '../marcas'
import { PAGINAS_COMBUSTIVEL, diaCompleto } from '../paginas-combustivel'
import type { DadosDaPagina } from '../paginas-combustivel'
import { linkGoogleMaps } from '../postos'
import { BOMBAVEL } from '../verticais'
import { FaixaDeFoto } from '../components/FotosDaPagina'
import { FOTOS_POR_VERTICAL } from '../imagens'

const reais = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const LITROS_DO_TANQUE = 40

export default function PaginaCombustivel({ dados }: { dados: DadosDaPagina }) {
  const { config, unidade, menor, maior, media, abaixoDaMedia, ranking, total, ultimaColeta } = dados
  const porLitro = unidade === 'litro'
  const outras = PAGINAS_COMBUSTIVEL.filter((p) => p.slug !== config.slug)
  const vendedores = config.vendedor === 'posto' ? 'postos' : 'revendedores'
  return (
    <article className="space-y-6">
      <header className="space-y-2">
        <p className="text-xs text-gray-400">
          <Link href="/" className="hover:text-bomba-700">início</Link>
          {' / '}
          <Link href="/bomba" className="hover:text-bomba-700">BombaVel</Link>
        </p>
        <h1 className="text-2xl font-extrabold text-gray-900">{config.h1}</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-gray-600">
          O menor preço de {config.nome} na última pesquisa da ANP é <strong>{reais(menor.preco)}</strong> por {unidade},
          em {menor.nome}
          {menor.bairro ? ` (${menor.bairro})` : ''}.
          {abaixoDaMedia > 0 && (
            <>
              {' '}
              É {reais(abaixoDaMedia)} abaixo da média de {reais(media)} entre {total} {vendedores}
              {porLitro && `, ou ${reais(abaixoDaMedia * LITROS_DO_TANQUE)} a menos num tanque de ${LITROS_DO_TANQUE} litros`}.
            </>
          )}{' '}
          O mais caro cobra {reais(maior.preco)}. Coletas da ANP até {diaCompleto(ultimaColeta)}, cada posto com a sua data.
        </p>
      </header>

      <FaixaDeFoto ids={FOTOS_POR_VERTICAL.bombavel} inicio={1} />

      <section className={`rounded-2xl border p-5 ${BOMBAVEL.cartao}`} aria-label="menor preço">
        <p className={`text-xs font-semibold uppercase tracking-wider ${BOMBAVEL.titulo}`}>menor preço</p>
        <p className="mt-1 text-3xl font-bold text-gray-900">
          {reais(menor.preco)}
          <span className="ml-1 text-base font-normal text-gray-500">/ {unidade}</span>
        </p>
        <div className="mt-1 flex items-center gap-2">
          <LogoMarca marca={marcaDoPosto(menor.bandeira)} />
          <p className="text-sm text-gray-700">
            {menor.nome}
            {menor.bandeira ? ` · ${menor.bandeira}` : ''}
          </p>
        </div>
        <p className="text-xs text-gray-500">{menor.endereco}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a
            href={linkGoogleMaps(menor)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center rounded-lg border border-bomba-300 bg-white px-3 py-1.5 text-xs font-semibold text-bomba-700 hover:bg-bomba-50"
          >
            Abrir no Google Maps
          </a>
          <CompartilharAchado
            cor="bomba"
            nome={config.nome}
            href={linkAchadoCombustivel({
              combustivel: config.nome.charAt(0).toUpperCase() + config.nome.slice(1),
              unidade,
              preco: menor.preco,
              posto: menor.nome,
              dataColeta: menor.dataColeta,
              abaixoDaMedia,
            })}
          />
        </div>
      </section>

      <section aria-labelledby="ranking">
        <h2 id="ranking" className="mb-2 text-lg font-bold text-gray-900">
          {total} {vendedores}, do mais barato ao mais caro
        </h2>
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
                <th className="px-4 py-2.5">#</th>
                <th className="px-4 py-2.5">{config.vendedor === 'posto' ? 'posto' : 'revendedor'}</th>
                <th className="hidden px-4 py-2.5 sm:table-cell">bairro</th>
                <th className="px-4 py-2.5">preço / {unidade}</th>
                <th className="hidden px-4 py-2.5 sm:table-cell">coleta</th>
                <th className="px-4 py-2.5">mapa</th>
              </tr>
            </thead>
            <tbody>
              {ranking.map((l, i) => (
                <tr key={`${l.nome}@@${l.endereco}`} className={i === 0 ? 'bg-bomba-50' : 'border-t border-gray-100'}>
                  <td className="px-4 py-2.5 text-gray-400">{i + 1}</td>
                  <td className="px-4 py-2.5 font-semibold text-gray-800">
                    {l.nome}
                    <span className="block text-xs font-normal text-gray-400">
                      {[l.bandeira, l.bairro].filter(Boolean).join(' · ')}
                      <span className="sm:hidden"> · coleta {diaCompleto(l.dataColeta)}</span>
                    </span>
                  </td>
                  <td className="hidden px-4 py-2.5 text-gray-600 sm:table-cell">{l.bairro || '—'}</td>
                  <td className="px-4 py-2.5 font-semibold text-gray-900">{reais(l.preco)}</td>
                  <td className="hidden px-4 py-2.5 text-gray-500 sm:table-cell">{diaCompleto(l.dataColeta)}</td>
                  <td className="px-4 py-2.5">
                    <a
                      href={linkGoogleMaps(l)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs font-semibold text-bomba-700 underline"
                    >
                      Google Maps<span className="sr-only"> de {l.nome} (abre em outra aba)</span>
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-gray-500">
          Os preços vêm da pesquisa semanal da ANP, e cada posto aparece com a data da sua coleta. O {config.vendedor} pode
          ter reajustado depois dessa data, então confirme o preço na bomba. {porLitro ? '' : 'O gás é vendido por botijão de 13 kg, não por litro. '}
          O Mercavel não tem relação com os postos.
        </p>
      </section>

      <nav aria-label="outros combustíveis" className="flex flex-wrap gap-2 text-sm">
        <span className="text-gray-500">Veja também:</span>
        {outras.map((p) => (
          <Link key={p.slug} href={`/${p.slug}`} className="font-semibold text-bomba-700 underline">
            {p.nome.replace(' (botijão de 13 kg)', '')}
          </Link>
        ))}
        <Link href="/bomba" className="font-semibold text-bomba-700 underline">
          todos os combustíveis
        </Link>
      </nav>
    </article>
  )
}
