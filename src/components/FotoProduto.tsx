import IconeComida from './IconeComida'
import { emojiDoProduto } from '../emoji'
import type { Product } from '../types'

// foto original do produto quando a coleta trouxe uma; senão, o emoji de sempre.
// o quadrado tem o mesmo tamanho do IconeComida pra não mexer no layout do card.
const tamanhos = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-11 w-11 rounded-xl',
  lg: 'h-16 w-16 rounded-2xl',
} as const

export default function FotoProduto({ produto, tamanho = 'md' }: { produto: Product; tamanho?: keyof typeof tamanhos }) {
  if (!produto.imageUrl) {
    return <IconeComida emoji={emojiDoProduto(produto.name, produto.subcategory, produto.categoryId)} tamanho={tamanho} />
  }
  return (
    <img
      src={produto.imageUrl}
      alt=""
      loading="lazy"
      className={`shrink-0 bg-white object-contain ring-1 ring-gray-200 ${tamanhos[tamanho]}`}
    />
  )
}
