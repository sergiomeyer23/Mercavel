import BrandSymbol from './BrandSymbol'
import { BRANDS, type Brand } from './brand-config'

/** Fundo em que a marca vai aparecer: muda só a cor do nome. */
export type Theme = 'light' | 'dark'

interface NameProps {
  brand: Brand
  /** tamanho do símbolo que acompanha o nome, em px */
  size?: number
  theme?: Theme
  label?: string
  className?: string
}

/** Só o nome, servido como SVG estático cacheável em public/brands/ (sem duplicar paths no HTML). */
export function BrandName({ brand, size = 40, theme = 'dark', label, className = '' }: NameProps) {
  const { palavra } = BRANDS[brand]
  // o nome tem 0,48 da altura do símbolo, como na referência; 156 é a altura do viewBox
  const altura = 0.48
  const largura = (altura * palavra.largura) / 156

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/brands/${brand}/name-${theme}.svg`}
      alt={label ?? ''}
      aria-hidden={label ? undefined : true}
      width={Math.round(size * largura)}
      height={Math.round(size * altura)}
      decoding="async"
      style={{
        width: `calc(var(--marca-lado, ${size}px) * ${largura})`,
        height: `calc(var(--marca-lado, ${size}px) * ${altura})`,
      }}
      className={`shrink-0 ${className}`}
    />
  )
}

/** Símbolo + nome. */
export default function BrandLogo({ brand, size = 40, theme = 'dark', className = '' }: Omit<NameProps, 'label'>) {
  return (
    <span role="img" aria-label={BRANDS[brand].nome} className={`inline-flex items-center gap-2.5 sm:gap-3 ${className}`}>
      <BrandSymbol brand={brand} size={size} />
      <BrandName brand={brand} size={size} theme={theme} />
    </span>
  )
}
