'use client'

// Ponte entre as telas (escritas com a API do react-router) e a navegação do Next.js App Router.
// Mantém Link, NavLink, useNavigate, useParams, useSearchParams e Navigate com o mesmo jeito de usar,
// pra a migração não mexer na lógica das telas.
import NextLink from 'next/link'
import {
  useParams as useParamsDoNext,
  usePathname,
  useRouter,
  useSearchParams as useSearchParamsDoNext,
} from 'next/navigation'
import { useEffect } from 'react'
import type { ComponentProps, ReactNode } from 'react'

type PropsDoLink = Omit<ComponentProps<typeof NextLink>, 'href'> & { to: string }

export function Link({ to, prefetch = false, ...resto }: PropsDoLink) {
  return <NextLink href={to} prefetch={prefetch} {...resto} />
}

type PropsDoNavLink = Omit<PropsDoLink, 'className' | 'children'> & {
  end?: boolean
  className?: string | ((estado: { isActive: boolean }) => string)
  children?: ReactNode
}

// link do menu: sabe se é a página atual (end = só a URL exata)
export function NavLink({ to, end, className, prefetch = false, ...resto }: PropsDoNavLink) {
  const caminho = usePathname() ?? '/'
  const isActive = end ? caminho === to : caminho === to || caminho.startsWith(to.endsWith('/') ? to : to + '/')
  return (
    <NextLink
      href={to}
      prefetch={prefetch}
      aria-current={isActive ? 'page' : undefined}
      className={typeof className === 'function' ? className({ isActive }) : className}
      {...resto}
    />
  )
}

export function useNavigate() {
  const router = useRouter()
  return (para: string, opcoes?: { replace?: boolean }) => (opcoes?.replace ? router.replace(para) : router.push(para))
}

// parâmetros da rota (/produto/[id] -> { id }), já decodificados
export function useParams(): Record<string, string | undefined> {
  const params = useParamsDoNext() ?? {}
  const saida: Record<string, string | undefined> = {}
  for (const [chave, valor] of Object.entries(params)) {
    const texto = Array.isArray(valor) ? valor.join('/') : valor
    saida[chave] = texto === undefined ? undefined : decodeURIComponent(texto)
  }
  return saida
}

type NovosParams = URLSearchParams | Record<string, string>

export function useSearchParams(): [URLSearchParams, (novos: NovosParams, opcoes?: { replace?: boolean }) => void] {
  const atuais = useSearchParamsDoNext()
  const router = useRouter()
  const caminho = usePathname() ?? '/'
  const params = new URLSearchParams(atuais?.toString() ?? '')
  function mudar(novos: NovosParams, opcoes?: { replace?: boolean }) {
    const texto = (novos instanceof URLSearchParams ? novos : new URLSearchParams(novos)).toString()
    const destino = texto ? `${caminho}?${texto}` : caminho
    if (opcoes?.replace) router.replace(destino, { scroll: false })
    else router.push(destino, { scroll: false })
  }
  return [params, mudar]
}

// redireciona assim que aparece na tela (equivale ao <Navigate> do react-router)
export function Navigate({ to, replace }: { to: string; replace?: boolean }) {
  const router = useRouter()
  useEffect(() => {
    if (replace) router.replace(to)
    else router.push(to)
  }, [router, to, replace])
  return null
}
