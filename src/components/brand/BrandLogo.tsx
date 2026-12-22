import BrandSymbol from './BrandSymbol'
import { BRANDS, CREME, PESO_DO_NOME, TINTA, type Brand } from './brand-config'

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

/** Só o nome, em curvas (não depende de fonte carregada). */
export function BrandName({ brand, size = 40, theme = 'dark', label, className = '' }: NameProps) {
  const { palavra } = BRANDS[brand]
  // o nome tem 0,48 da altura do símbolo, como na referência; 156 é a altura do viewBox
  const altura = 0.48
  const largura = (altura * palavra.largura) / 156

  return (
    <svg
      viewBox={palavra.viewBox}
      width={size * largura}
      height={size * altura}
      style={{
        width: `calc(var(--marca-lado, ${size}px) * ${largura})`,
        height: `calc(var(--marca-lado, ${size}px) * ${altura})`,
        color: theme === 'dark' ? CREME : TINTA,
      }}
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={PESO_DO_NOME}
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
      focusable="false"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <path d={palavra.d} />
    </svg>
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
