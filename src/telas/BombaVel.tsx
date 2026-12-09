'use client'

import { useEffect, useMemo, useState } from 'react'
import { carregarPostos, postos } from '../data'
import { Link } from '../navegacao'
import { menorPrecoPorCombustivel, precosAtuais, ultimaAtualizacao, unidadeDoCombustivel } from '../postos'
import type { Posto } from '../postos'
import { brl } from '../utils'
import { BOMBAVEL } from '../verticais'
import { Carregando } from '../components/ComDados'
import { IconeBombaVel } from '../components/LogosVerticais'
import AvisarErroDoItem from '../components/AvisarErroDoItem'
import CompartilharAchado from '../components/CompartilharAchado'
import { linkAvisarErroDoItem } from '../contato'
import { URL_MERCAVEL, linkAchadoCombustivel } from '../compartilhar'
import LinksDoPosto from '../components/LinksDoPosto'
import LogoMarca from '../components/LogoMarca'
import { marcaDoPosto } from '../marcas'
import { FundoCarrossel } from '../components/FotosDaPagina'

// tanque de referência para a conta de economia (carro de passeio comum)
const LITROS_DO_TANQUE = 40

// data ISO (AAAA-MM-DD) -> DD/MM/AAAA, sem fuso: a data da coleta é um dia, não um instante
function formatarData(iso: string) {
  const [ano, mes, dia] = iso.slice(0, 10).split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : iso
}

// "R$ 0,31 (4,8%) abaixo da média" — ou nada, quando não há de onde comparar
function ComparacaoComAMedia({ m }: { m: ReturnType<typeof menorPrecoPorCombustivel>[number] }) {
  if (m.postosNaMedia < 2) {
    return <p className="mt-3 text-xs text-gray-500">só um posto vende este combustível: sem média para comparar.</p>
  }
  const porLitro = unidadeDoCombustivel(m.combustivel) === 'litro'
  if (m.abaixoDaMedia <= 0) {
    return (
      <p className="mt-3 text-xs text-gray-500">
        no preço médio dos {m.postosNaMedia} postos ({brl(m.media)}).
      </p>
    )
  }
  return (
    <div className="mt-3 rounded-xl bg-bomba-50 px-3 py-2">
      <p className="text-sm font-bold text-bomba-700">
        {brl(m.abaixoDaMedia)} ({m.percentualAbaixo.toLocaleString('pt-BR')}%) abaixo da média
      </p>
      <p className="text-xs text-gray-600">
        média de {m.postosNaMedia} postos: {brl(m.media)}
        {porLitro && ` · num tanque de ${LITROS_DO_TANQUE} L, ${brl(m.abaixoDaMedia * LITROS_DO_TANQUE)} a menos`}
      </p>
    </div>
  )
}

export default function BombaVel() {
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let ativo = true
    carregarPostos().then(
      () => ativo && setPronto(true),
      () => ativo && setErro(true),
    )
    return () => {
      ativo = false
    }
  }, [tentativa])

  const atuais = useMemo(() => (pronto ? precosAtuais(postos) : []), [pronto])
  const menores = useMemo(() => (pronto ? menorPrecoPorCombustivel(postos) : []), [pronto])
  const atualizacao = useMemo(() => (pronto ? ultimaAtualizacao(postos) : null), [pronto])
  const postosAgrupados = useMemo(() => {
    const grupos = new Map<string, { nome: string; bandeira: string; endereco: string; bairro?: string; precos: Posto[] }>()
    for (const p of atuais) {
      const chave = `${p.nome}@@${p.endereco}`
      const grupo = grupos.get(chave) ?? { nome: p.nome, bandeira: p.bandeira, endereco: p.endereco, bairro: p.bairro, precos: [] }
      grupo.precos.push(p)
      grupos.set(chave, grupo)
    }
    return [...grupos.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }, [atuais])

  if (!pronto && !erro) return <Carregando texto="carregando preços dos postos..." />

  if (erro) {
    return (
      <div role="alert" className="py-20 text-center text-sm text-gray-500">
        <p>não deu pra carregar os preços dos postos. confira a conexão.</p>
        <button
          onClick={() => {
            setErro(false)
            setTentativa((t) => t + 1)
          }}
          className={`mt-4 rounded-lg px-4 py-2 text-sm font-semibold ${BOMBAVEL.botao}`}
        >
          tentar de novo
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <section className="relative isolate overflow-hidden rounded-3xl bg-bomba-800 px-6 pb-24 pt-48 text-white sm:px-10 sm:pb-16 sm:pt-14">
        <FundoCarrossel vertical="bombavel" />
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-bomba-amarelo">
          <IconeBombaVel className="h-6 w-6 text-white" />
          BombaVel · preços da ANP · Cascavel/PR
        </p>
        <h1 className="mt-3 max-w-2xl text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Onde o combustível custa menos em Cascavel
        </h1>
        <p className="mt-3 max-w-xl text-pretty text-base text-gray-200">
          Menor preço de gasolina, etanol, diesel e GLP nos postos da cidade, com a data de cada coleta.
        </p>
        {atualizacao && (
          <p className="mt-4 text-xs text-gray-300">última atualização: {formatarData(atualizacao)}</p>
        )}
      </section>

      {atuais.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center">
          <p className="text-base font-semibold text-gray-900">Ainda não temos preços de combustível</p>
          <p className="mt-1 text-sm text-gray-500">
            Os preços dos postos chegam pela coleta da ANP e ainda não foram carregados. Volte em breve —
            nenhum valor aqui é estimado.
          </p>
        </div>
      ) : (
        <>
          <section>
            <h2 className="mb-3 text-lg font-bold text-gray-900">Menor preço por combustível</h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {menores.map((m) => (
                <div key={m.combustivel} className="flex flex-col rounded-2xl border border-bomba-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-wider text-bomba-700">{m.combustivel}</p>
                  <p className="mt-2 text-2xl font-bold text-gray-900">
                    {brl(m.preco)}
                    <span className="ml-1 text-sm font-normal text-gray-500">/ {unidadeDoCombustivel(m.combustivel)}</span>
                  </p>
                  <div className="mt-1 flex items-center gap-2">
                    <LogoMarca marca={marcaDoPosto(m.bandeira)} />
                    <p className="min-w-0 text-sm text-gray-600">
                      {m.posto}
                      {m.bandeira ? ` · ${m.bandeira}` : ''}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-gray-400">coletado em {formatarData(m.dataColeta)}</p>
                  <ComparacaoComAMedia m={m} />
                  <LinksDoPosto posto={{ nome: m.posto, endereco: m.endereco, bairro: m.bairro }} />
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <CompartilharAchado
                      cor="bomba"
                      nome={m.combustivel}
                      href={linkAchadoCombustivel({
                        combustivel: m.combustivel,
                        unidade: unidadeDoCombustivel(m.combustivel),
                        preco: m.preco,
                        posto: m.posto,
                        dataColeta: m.dataColeta,
                        abaixoDaMedia: m.abaixoDaMedia,
                      })}
                    />
                    <AvisarErroDoItem
                      item={`${m.combustivel} em ${m.posto}`}
                      href={linkAvisarErroDoItem({
                        item: `${m.combustivel} em ${m.posto}`,
                        url: `${URL_MERCAVEL}/bomba`,
                        precoMostrado: `${brl(m.preco)} por ${unidadeDoCombustivel(m.combustivel)} (coleta ${formatarData(m.dataColeta)})`,
                      })}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-2 text-sm text-gray-600">
              Ranking completo por posto:{' '}
              <Link to="/gasolina-mais-barata-cascavel" className="font-semibold text-bomba-700 underline">gasolina</Link>
              {' · '}
              <Link to="/etanol-cascavel" className="font-semibold text-bomba-700 underline">etanol</Link>
              {' · '}
              <Link to="/gas-de-cozinha-cascavel" className="font-semibold text-bomba-700 underline">gás de cozinha</Link>
            </p>
            <p className="mt-2 text-xs text-gray-500">
              o GLP é vendido por botijão de 13 kg, não por litro — o preço acima é o do botijão. a média é a dos
              preços mais recentes de cada posto; os links abrem a busca do posto no mapa pelo endereço da ANP.
            </p>
          </section>

          <section>
            <h2 className="mb-3 text-lg font-bold text-gray-900">Postos ({postosAgrupados.length})</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {postosAgrupados.map((g) => (
                <div key={`${g.nome}@@${g.endereco}`} className="rounded-2xl border border-gray-200 bg-white p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900">{g.nome}</p>
                      <p className="text-xs text-gray-500">
                        {g.bandeira ? `${g.bandeira} · ` : ''}
                        {g.endereco}
                      </p>
                    </div>
                    <LogoMarca marca={marcaDoPosto(g.bandeira)} />
                  </div>
                  <ul className="mt-3 space-y-1.5">
                    {g.precos
                      .slice()
                      .sort((a, b) => a.combustivel.localeCompare(b.combustivel, 'pt-BR'))
                      .map((p) => (
                        <li key={p.combustivel} className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="text-gray-700">{p.combustivel}</span>
                          <span className="text-right">
                            <span className="font-semibold text-gray-900">{brl(p.preco)}</span>
                            <span className="text-xs text-gray-500"> / {unidadeDoCombustivel(p.combustivel)}</span>
                            <span className="block text-xs text-gray-400">{formatarData(p.dataColeta)}</span>
                          </span>
                        </li>
                      ))}
                  </ul>
                  <LinksDoPosto posto={g} />
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
