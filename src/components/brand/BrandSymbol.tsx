import { BRANDS, type Brand } from './brand-config'

export interface BrandSymbolProps {
  brand: Brand
  /** altura em px (a largura acompanha o desenho); para responsivo, defina --marca-lado por classe (ex.: "sm:[--marca-lado:44px]") */
  size?: number
  /** uma cor só: herda a cor do texto em vez da cor da marca */
  mono?: boolean
  /** nome acessível quando o símbolo aparece sozinho; sem ele o desenho é só decoração */
  label?: string
  className?: string
}

export default function BrandSymbol({ brand, size = 24, mono, label, className = '' }: BrandSymbolProps) {
  const { cor, simbolo } = BRANDS[brand]
  const altura = `var(--marca-lado, ${size}px)`
  const [, , w, h] = simbolo.viewBox.split(' ').map(Number)
  const proporcao = w! / h!

  return (
    <svg
      viewBox={simbolo.viewBox}
      width={size * proporcao}
      height={size}
      style={{ width: `calc(${altura} * ${proporcao})`, height: altura, color: mono ? undefined : cor }}
      fill="currentColor"
      className={`shrink-0 ${className}`}
      data-marca={brand}
      focusable="false"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <path fillRule="evenodd" d={simbolo.d} />
      {simbolo.brilho && <path className="marca-brilho" d={simbolo.brilho} />}
    </svg>
  )
}
