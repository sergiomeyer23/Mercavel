import { useCesta } from '../context/BasketContext'

export default function AddToBasket({ productId, nome }: { productId: string; nome?: string }) {
  const { adicionar } = useCesta()

  return (
    <button
      type="button"
      onClick={() => adicionar(productId, nome)}
      className="shrink-0 whitespace-nowrap rounded-lg border border-gray-300 bg-white min-h-[44px] px-3 py-2 text-sm font-semibold text-gray-600 hover:border-marca-500 hover:text-marca-700"
    >
      + comparar
    </button>
  )
}
