'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ResumoDoMenu } from '../../links-do-site'
import { IconeMenu } from '../portal/Icones'
import { MenuGlobalMovel } from './MenuGlobalMovel'

const CAMINHO_DO_RESUMO = '/api/resumo-do-menu'

function ehResumoDoMenu(valor: unknown): valor is ResumoDoMenu {
  const resumo = valor as Partial<ResumoDoMenu> | null
  return [resumo?.produtos, resumo?.postos, resumo?.precosDeFarmacia].every((n) => typeof n === 'number')
}

async function buscarResumoDoMenu(): Promise<ResumoDoMenu | null> {
  try {
    const resposta = await fetch(CAMINHO_DO_RESUMO)
    const corpo: unknown = resposta.ok ? await resposta.json() : null
    return ehResumoDoMenu(corpo) ? corpo : null
  } catch {
    // sem internet o menu continua servindo: as descrições ficam só com a marca
    return null
  }
}

/** Botão de três linhas e o menu que ele abre. A home já traz o resumo; as outras páginas pedem ao abrir. */
export function BotaoDoMenu({ resumoInicial = null }: { resumoInicial?: ResumoDoMenu | null }) {
  const [aberto, setAberto] = useState(false)
  const [resumoBuscado, setResumoBuscado] = useState<ResumoDoMenu | null>(null)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const resumo = resumoInicial ?? resumoBuscado

  function abrir() {
    // entrada própria no histórico: o "voltar" do celular fecha o menu em vez de sair da página
    window.history.pushState(null, '')
    setAberto(true)
    if (!resumo) void buscarResumoDoMenu().then(setResumoBuscado)
  }

  const esconder = useCallback(() => {
    setAberto(false)
    botaoRef.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    if (!aberto) return
    window.addEventListener('popstate', esconder)
    return () => window.removeEventListener('popstate', esconder)
  }, [aberto, esconder])

  const fechar = useCallback(() => window.history.back(), [])
  const fecharAoNavegar = useCallback(() => setAberto(false), [])

  return (
    <>
      <button
        ref={botaoRef}
        type="button"
        aria-label="Abrir menu"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        onClick={abrir}
        className="-mr-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-mavi-texto md:hidden"
      >
        <IconeMenu className="h-6 w-6" />
      </button>
      {aberto && <MenuGlobalMovel resumo={resumo} aoFechar={fechar} aoNavegar={fecharAoNavegar} />}
    </>
  )
}
