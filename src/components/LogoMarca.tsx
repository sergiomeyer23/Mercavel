'use client'

import type { Marca } from '../marcas'

// a logo é decorativa: o nome da marca já aparece em texto ao lado (bandeira do posto, rede da farmácia).
// altura fixa e largura livre até um limite, porque as logos têm proporções bem diferentes (de 2:1 até 7:1)
const TAMANHOS = {
  sm: 'h-6 max-w-[84px] rounded',
  md: 'h-8 max-w-[112px] rounded-md',
}

export default function LogoMarca({ marca, tamanho = 'md' }: { marca: Marca | null; tamanho?: keyof typeof TAMANHOS }) {
  if (!marca) return null
  return (
    <img
      src={marca.logo}
      alt=""
      loading="lazy"
      className={`${TAMANHOS[tamanho]} w-auto shrink-0 bg-white object-contain`}
      onError={(e) => {
        // sem o arquivo, some em vez de mostrar o ícone de imagem quebrada
        e.currentTarget.style.display = 'none'
      }}
    />
  )
}
