'use client'

import { useRouter } from 'next/navigation'
import { Component, useEffect, useMemo, useState, useSyncExternalStore, useTransition } from 'react'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { LINHAS_DA_HOME, ORDENS_DA_HOME, diaDaAtualizacao } from '../../diferencas-home'
import type { DiferencasDaHome, OrdemDaHome } from '../../diferencas-home'
import { Link } from '../../navegacao'
import { IconeSeta } from './Icones'
import { LinhaDiferenca } from './LinhaDiferenca'
import { guardarSaidaDaHome, lerSaidaDaHome } from './saida-da-home'

/** `pronto` é o normal: a home sai do build com os dados. Os outros dois existem na nova tentativa. */
export type EstadoDaSecao = 'pronto' | 'carregando' | 'erro'

interface PropsSecaoDiferencas {
  diferencas: DiferencasDaHome
  /** Coleta mais recente dos mercados (ISO). */
  coletadoEm: string | null
  estado?: EstadoDaSecao
}

/** "Onde a diferença está grande" no celular (Figura 2). O desktop segue com RadarEconomia. */
export function SecaoDiferencas({ diferencas, coletadoEm, estado = 'pronto' }: PropsSecaoDiferencas) {
  return (
    <section aria-labelledby="diferencas-celular-titulo" className="scroll-mt-[60px] pt-5">
      <h2
        id="diferencas-celular-titulo"
        className="max-w-[300px] text-[26px] font-extrabold leading-[30px] tracking-tight text-mavi-texto"
      >
        Onde a diferença está grande
      </h2>
      <p className="mt-1 text-[13px] leading-5 text-mavi-apoio max-[380px]:tracking-tight">
        Mesmo produto, mercados diferentes.{coletadoEm && ` Coleta de ${diaDaAtualizacao(coletadoEm)}.`}
      </p>
      <LimiteDeErro alternativa={(limpar) => <ErroDasDiferencas aoRecuperar={limpar} />}>
        {estado === 'carregando' && <EsqueletoDasDiferencas />}
        {estado === 'erro' && <ErroDasDiferencas />}
        {estado === 'pronto' && <ListaDeDiferencas diferencas={diferencas} coletadoEm={coletadoEm} />}
      </LimiteDeErro>
    </section>
  )
}

const semAssinatura = () => () => {}

/** Data do navegador; null no HTML do build e na hidratação, para os dois baterem. */
function useAgora(): Date | null {
  const noNavegador = useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  )
  return useMemo(() => (noNavegador ? new Date() : null), [noNavegador])
}

function ListaDeDiferencas({ diferencas, coletadoEm }: Omit<PropsSecaoDiferencas, 'estado'>) {
  const [ordem, setOrdem] = useState<OrdemDaHome>('cesta-basica')
  const agora = useAgora()
  const itens = diferencas[ordem]
  const vazio = Object.values(diferencas).every((lista) => lista.length === 0)

  // Voltar do produto devolve a ordem e a rolagem de quando a pessoa saiu.
  useEffect(() => {
    const saida = lerSaidaDaHome()
    if (!saida) return
    const quadro = requestAnimationFrame(() => {
      // a ordem muda a altura das linhas: desenha primeiro, rola depois
      flushSync(() => setOrdem(saida.ordem))
      window.scrollTo({ top: saida.rolagemY, behavior: 'instant' })
    })
    return () => cancelAnimationFrame(quadro)
  }, [])

  if (vazio) {
    return <AvisoDaSecao>Não há diferença de preço para mostrar agora.</AvisoDaSecao>
  }

  return (
    <>
      <SeletorDeOrdem ordem={ordem} aoTrocar={setOrdem} />
      {itens.length > 0 ? (
        <ul className="mt-3 grid grid-cols-1 gap-2">
          {itens.map((item) => (
            <LinhaDiferenca
              key={item.id}
              item={item}
              coletaDaSecao={coletadoEm}
              agora={agora}
              aoAbrir={() => guardarSaidaDaHome(ordem)}
            />
          ))}
        </ul>
      ) : (
        <AvisoDaSecao>Não há diferença de preço para mostrar nesta ordem agora.</AvisoDaSecao>
      )}
      {/* mt-6: entre o último + e este botão também cabe o avatar da Mavi (use-lugar-livre.ts) */}
      <Link
        to="/dashboard"
        className="mt-6 flex h-[50px] items-center justify-center gap-2 rounded-2xl border border-mavi-borda bg-white text-base font-semibold text-mavi-texto hover:bg-mavi-fundo"
      >
        Ver todas as diferenças
        <IconeSeta className="h-5 w-5" />
      </Link>
    </>
  )
}

interface PropsSeletorDeOrdem {
  ordem: OrdemDaHome
  aoTrocar: (ordem: OrdemDaHome) => void
}

// Rádios nativos: setas do teclado e "selecionado" no leitor de tela saem de graça.
// Ativo em mavi-escuro: branco sobre o verde primário dá 2,4:1, abaixo do AA.
function SeletorDeOrdem({ ordem, aoTrocar }: PropsSeletorDeOrdem) {
  return (
    <fieldset className="mt-3">
      <legend className="sr-only">Ordenar diferenças por</legend>
      <div className="flex h-12 rounded-full bg-mavi-fundo p-0.5">
        {ORDENS_DA_HOME.map(({ id, rotulo }) => (
          <label
            key={id}
            className={`relative flex h-11 flex-auto cursor-pointer items-center justify-center whitespace-nowrap rounded-full px-1.5 text-[13px] font-semibold min-[380px]:text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-mavi-escuro ${ordem === id ? 'bg-mavi-escuro text-white' : 'text-mavi-texto'}`}
          >
            <input
              type="radio"
              name="ordem-das-diferencas"
              value={id}
              checked={ordem === id}
              onChange={() => aoTrocar(id)}
              className="absolute inset-0 cursor-pointer appearance-none rounded-full outline-none"
            />
            <span className="pointer-events-none relative">{rotulo}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function AvisoDaSecao({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 rounded-[18px] border border-dashed border-mavi-borda px-4 py-6 text-center text-sm text-mavi-apoio">
      {children}
    </p>
  )
}

/** Mesmas alturas da lista pronta: seletor, quatro linhas e botão. */
function EsqueletoDasDiferencas() {
  const bloco = 'bg-mavi-fundo motion-safe:animate-pulse'
  return (
    <div role="status" aria-label="Carregando diferenças" data-testid="esqueleto-diferencas">
      <div className={`mt-3 h-12 rounded-full ${bloco}`} />
      <div className="mt-3 grid gap-2">
        {Array.from({ length: LINHAS_DA_HOME }, (_, i) => (
          <div key={i} className="flex h-[112px] gap-3 rounded-[18px] border border-mavi-borda p-3">
            <div className={`h-11 w-11 shrink-0 rounded-xl ${bloco}`} />
            <div className="flex-1 space-y-2">
              <div className={`h-5 w-3/4 rounded ${bloco}`} />
              <div className={`h-6 w-1/2 rounded ${bloco}`} />
              <div className={`h-4 w-2/5 rounded ${bloco}`} />
            </div>
          </div>
        ))}
      </div>
      <div className={`mt-6 h-[50px] rounded-2xl ${bloco}`} />
    </div>
  )
}

function ErroDasDiferencas({ aoRecuperar }: { aoRecuperar?: () => void }) {
  const router = useRouter()
  const [tentando, iniciar] = useTransition()

  if (tentando) return <EsqueletoDasDiferencas />
  return (
    <div role="alert" className="mt-3 rounded-[18px] border border-mavi-borda bg-white px-4 py-6 text-center">
      <p className="text-base font-semibold text-mavi-texto">Não deu para carregar as diferenças.</p>
      <p className="mt-1 text-sm text-mavi-apoio">A busca e a sua lista continuam funcionando.</p>
      <button
        type="button"
        onClick={() =>
          // na mesma transição: a lista só volta a ser desenhada com a página nova já em mãos
          iniciar(() => {
            router.refresh()
            aoRecuperar?.()
          })
        }
        className="mt-3 inline-flex h-11 items-center rounded-2xl border border-mavi-borda px-5 text-base font-semibold text-mavi-texto"
      >
        Tentar de novo
      </button>
    </div>
  )
}

interface PropsLimiteDeErro {
  alternativa: (limpar: () => void) => ReactNode
  children: ReactNode
}

/** Falha ao desenhar a seção fica na seção: busca, lista e o resto da home seguem de pé. */
class LimiteDeErro extends Component<PropsLimiteDeErro, { falhou: boolean }> {
  state = { falhou: false }

  static getDerivedStateFromError(): { falhou: boolean } {
    return { falhou: true }
  }

  limpar = (): void => this.setState({ falhou: false })

  render(): ReactNode {
    return this.state.falhou ? this.props.alternativa(this.limpar) : this.props.children
  }
}
