'use client'

import { useState } from 'react'
import IconeComida from './IconeComida'
import { emojiDoProduto } from '../emoji'
import type { Product } from '../types'

// foto original do produto quando a coleta trouxe uma; senão, o emoji de sempre.
// foto que falha ao carregar (link morto do mercado) cai pro emoji em vez de
// mostrar o ícone de imagem quebrada.
// o quadrado tem o mesmo tamanho do IconeComida pra não mexer no layout do card.
// `lado` repete a classe em px: com width e height no HTML o lugar da foto existe antes do CSS.
const tamanhos = {
  sm: { lado: 32, classe: 'h-8 w-8 rounded-lg' },
  md: { lado: 44, classe: 'h-11 w-11 rounded-xl' },
  lg: { lado: 64, classe: 'h-16 w-16 rounded-2xl' },
} as const

type ProdutoComFoto = Pick<Product, 'name' | 'imageUrl' | 'subcategory' | 'categoryId'>

export default function FotoProduto({ produto, tamanho = 'md' }: { produto: ProdutoComFoto; tamanho?: keyof typeof tamanhos }) {
  const [falhou, setFalhou] = useState(false)
  if (!produto.imageUrl || falhou) {
    return <IconeComida emoji={emojiDoProduto(produto.name, produto.subcategory, produto.categoryId)} tamanho={tamanho} />
  }
  const { lado, classe } = tamanhos[tamanho]
  return (
    <img
      // no HTML do build a foto pode falhar antes de o React assumir, e aí o onError não chega
      ref={(img) => {
        if (img?.currentSrc && img.complete && img.naturalWidth === 0) setFalhou(true)
      }}
      src={produto.imageUrl}
      alt=""
      width={lado}
      height={lado}
      loading="lazy"
      onError={() => setFalhou(true)}
      className={`shrink-0 bg-white object-contain ring-1 ring-gray-200 ${classe}`}
    />
  )
}
