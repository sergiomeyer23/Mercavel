'use client'

import Image from 'next/image'
import { Link } from '../navegacao'
import { useCarrossel } from '../carrossel'
import { FOTOS, FOTOS_POR_VERTICAL, fotoGrande, fotoPequena } from '../imagens'
import type { IdFoto, Vertical } from '../imagens'

// Fotos que ilustram as páginas, em carrossel (uma dissolve na outra a cada 6 s). São decorativas (alt vazio):
// o conteúdo da página não depende delas. Ficam em arquivos estáticos (unoptimized: já saem otimizadas de
// public/fotos) e a autoria de cada uma aparece na legenda e na página /creditos.

// todas as fotos empilhadas; só a da vez fica visível (as outras, transparentes, já ficam carregadas)
function Fotos({ ids, indice, pequena, sizes, prioridade }: { ids: readonly IdFoto[]; indice: number; pequena?: boolean; sizes: string; prioridade?: boolean }) {
  return (
    <>
      {ids.map((id, i) => (
        <Image
          key={id}
          src={pequena ? fotoPequena(id) : fotoGrande(id)}
          alt=""
          fill
          sizes={sizes}
          unoptimized
          priority={prioridade && i === 0}
          className={'object-cover transition-opacity duration-1000 motion-reduce:transition-none ' + (i === indice ? 'opacity-100' : 'opacity-0')}
          style={{ objectPosition: FOTOS[id].posicao }}
        />
      ))}
    </>
  )
}

function Credito({ id, className = '' }: { id: IdFoto; className?: string }) {
  const foto = FOTOS[id]
  return (
    <p className={'text-[12px] leading-tight text-white/90 [text-shadow:0_1px_3px_rgba(0,0,0,0.9)] ' + className}>
      Foto: {foto.legenda}
      {foto.ilustrativa ? ' (ilustrativa)' : ''} ·{' '}
      <Link to="/creditos" className="underline hover:text-white">
        créditos
      </Link>
    </p>
  )
}

// pontos pra escolher a foto + botão de pausa
function Controles({ total, indice, irPara, pausado, alternarPausa }: { total: number; indice: number; irPara: (i: number) => void; pausado: boolean; alternarPausa: () => void }) {
  if (total < 2) return null
  return (
    <div className="flex items-center gap-0.5">
      <div role="group" aria-label="Escolher a foto" className="flex items-center">
        {Array.from({ length: total }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => irPara(i)}
            aria-label={`Mostrar a foto ${i + 1} de ${total}`}
            aria-current={i === indice ? 'true' : undefined}
            className="group/ponto p-2"
          >
            <span className={'block h-2 w-2 rounded-full transition-colors ' + (i === indice ? 'bg-white' : 'bg-white/45 group-hover/ponto:bg-white/80')} />
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={alternarPausa}
        aria-pressed={pausado}
        className="rounded-full px-2 py-1 text-[12px] font-semibold text-white/90 [text-shadow:0_1px_3px_rgba(0,0,0,0.9)] hover:text-white"
      >
        {pausado ? 'Retomar fotos' : 'Pausar fotos'}
      </button>
    </div>
  )
}

// fundo do bloco de destaque de uma vertical: o bloco precisa ter "relative isolate overflow-hidden"
// e uns 4 rem de respiro embaixo (é onde ficam a legenda e os controles)
export function FundoCarrossel({ vertical, inicio = 0 }: { vertical: Vertical; inicio?: number }) {
  const ids = FOTOS_POR_VERTICAL[vertical]
  const { indice, irPara, pausado, alternarPausa } = useCarrossel(ids.length, inicio)
  return (
    <>
      {/* celular: faixa de foto no topo do card, esmaecendo pra cor; desktop: painel à direita, esmaecendo pra esquerda
          (assim a loja aparece inteira e o texto fica sobre a cor lisa) */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-32 [mask-image:linear-gradient(to_bottom,black_60%,transparent)] sm:inset-y-0 sm:left-auto sm:right-0 sm:h-auto sm:w-[54%] sm:opacity-30 lg:opacity-100 lg:[mask-image:linear-gradient(to_right,transparent,rgba(0,0,0,0.2)_55%,black)]"
      >
        <Fotos ids={ids} indice={indice} sizes="(min-width: 640px) 600px, 100vw" prioridade />
      </div>
      <div className="absolute inset-x-5 bottom-1 flex flex-wrap items-end justify-between gap-x-4 sm:inset-x-8">
        <Credito id={ids[indice]} className="pb-2.5" />
        <Controles total={ids.length} indice={indice} irPara={irPara} pausado={pausado} alternarPausa={alternarPausa} />
      </div>
    </>
  )
}

// faixa baixa, pro topo das páginas que não têm bloco de destaque. Uma foto só (ex.: a loja de um mercado) fica parada
export function FaixaDeFoto({ ids, inicio = 0, className = '' }: { ids: readonly IdFoto[]; inicio?: number; className?: string }) {
  const { indice, irPara, pausado, alternarPausa } = useCarrossel(ids.length, inicio)
  return (
    <figure className={'relative h-32 overflow-hidden rounded-2xl bg-gray-200 sm:h-40 ' + className}>
      <Fotos ids={ids} indice={indice} sizes="(min-width: 1024px) 1024px, 100vw" />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
      <figcaption className="absolute inset-x-4 bottom-0.5 flex flex-wrap items-end justify-between gap-x-4">
        <Credito id={ids[indice]} className="pb-2" />
        <Controles total={ids.length} indice={indice} irPara={irPara} pausado={pausado} alternarPausa={alternarPausa} />
      </figcaption>
    </figure>
  )
}

const TRIO = [
  { vertical: 'mercavel', rotulo: 'Supermercados' },
  { vertical: 'bombavel', rotulo: 'Postos de combustível' },
  { vertical: 'medivel', rotulo: 'Farmácias' },
] as const

// as três verticais lado a lado, pro topo das páginas que misturam os três assuntos; cada quadro troca de foto
export function FaixaDasVerticais({ className = '' }: { className?: string }) {
  const { indice, irPara, pausado, alternarPausa } = useCarrossel(FOTOS_POR_VERTICAL.mercavel.length)
  return (
    <div className={className}>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {TRIO.map((t, n) => {
          const ids = FOTOS_POR_VERTICAL[t.vertical]
          // cada quadro anda um passo à frente do anterior, pra não trocarem todos iguais
          const vez = (indice + n) % ids.length
          return (
            <figure key={t.vertical} className="relative h-24 overflow-hidden rounded-xl bg-gray-200 sm:h-32">
              <Fotos ids={ids} indice={vez} pequena sizes="(min-width: 640px) 330px, 33vw" />
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 px-2.5 pb-1.5 text-[13px] font-semibold leading-tight text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.9)] sm:text-sm">
                {t.rotulo}
              </figcaption>
            </figure>
          )
        })}
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-end gap-x-3 text-[12px] text-gray-500">
        <span>
          Fotos de lojas de Cascavel (Google Maps) ·{' '}
          <Link to="/creditos" className="underline hover:text-gray-700">
            créditos
          </Link>
        </span>
        <div className="flex items-center">
          <div role="group" aria-label="Escolher as fotos" className="flex items-center">
            {FOTOS_POR_VERTICAL.mercavel.map((_, i) => (
              <button key={i} type="button" onClick={() => irPara(i)} aria-label={`Mostrar o conjunto de fotos ${i + 1} de ${FOTOS_POR_VERTICAL.mercavel.length}`} aria-current={i === indice ? 'true' : undefined} className="group/ponto p-1.5">
                <span className={'block h-2 w-2 rounded-full transition-colors ' + (i === indice ? 'bg-gray-600' : 'bg-gray-300 group-hover/ponto:bg-gray-500')} />
              </button>
            ))}
          </div>
          <button type="button" onClick={alternarPausa} aria-pressed={pausado} className="rounded px-1.5 py-1 font-semibold underline hover:text-gray-700">
            {pausado ? 'Retomar fotos' : 'Pausar fotos'}
          </button>
        </div>
      </div>
    </div>
  )
}

// foto de cada cartão da Home (a Home tem seu próprio controle): troca junto, um passo à frente do vizinho
export function FotoDoCartao({ vertical, passo, indice, className = '' }: { vertical: Vertical; passo: number; indice: number; className?: string }) {
  const ids = FOTOS_POR_VERTICAL[vertical]
  return (
    <div aria-hidden="true" className={className}>
      <Fotos ids={ids} indice={(indice + passo) % ids.length} pequena sizes="(min-width: 768px) 360px, 100vw" />
    </div>
  )
}
