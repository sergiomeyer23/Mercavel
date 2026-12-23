import type { ReactNode } from 'react'
import { PREVIA_LIGADA } from './tema'

/**
 * Lugar de uma imagem do Sérgio. Com o arquivo na pasta, mostra a imagem; sem ele, o desenho provisório.
 * Falta só a versão de celular (ou só a de computador)? A outra cobre as duas telas.
 */
export default function EspacoDeImagem({
  computador,
  celular,
  etiqueta,
  className = '',
  classeDaImagem = 'object-cover',
  classeDaEtiqueta = 'left-4 top-4',
  computadorDesde = 768,
  children,
}: {
  computador?: string
  celular?: string
  etiqueta: string
  className?: string
  classeDaImagem?: string
  classeDaEtiqueta?: string
  /** largura da tela, em px, a partir da qual vale a versão de computador */
  computadorDesde?: number
  children: ReactNode
}) {
  const imagem = celular ?? computador
  if (imagem)
    return (
      <div className={className}>
        <picture>
          {computador && <source media={`(min-width: ${computadorDesde}px)`} srcSet={computador} />}
          {/* imagem decorativa, com nome fixo na pasta public: não passa pelo otimizador do Next */}
          <img
            src={imagem}
            alt=""
            fetchPriority="high"
            className={'absolute inset-0 h-full w-full ' + classeDaImagem}
          />
        </picture>
      </div>
    )
  return (
    <div className={className}>
      {children}
      {/* a etiqueta é recado de montagem: nunca aparece no site publicado */}
      {PREVIA_LIGADA && <span className={'etiqueta-de-imagem ' + classeDaEtiqueta}>{etiqueta}</span>}
    </div>
  )
}
