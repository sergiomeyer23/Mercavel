import IconeComida from './IconeComida'
import { emojiDaCategoria } from '../emoji'

// foto real de um produto da categoria; senão, o emoji de sempre.
// o quadrado tem o mesmo tamanho do IconeComida pra não mexer no layout do card.
const tamanhos = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-11 w-11 rounded-xl',
  lg: 'h-16 w-16 rounded-2xl',
} as const

export default function FotoCategoria({
  imageUrl,
  categoriaId,
  tamanho = 'md',
}: {
  imageUrl?: string | null
  categoriaId: string
  tamanho?: keyof typeof tamanhos
}) {
  if (!imageUrl) {
    return <IconeComida emoji={emojiDaCategoria(categoriaId)} tamanho={tamanho} />
  }
  return (
    <img
      src={imageUrl}
      alt=""
      loading="lazy"
      className={`shrink-0 bg-white object-contain ring-1 ring-gray-200 ${tamanhos[tamanho]}`}
    />
  )
}
