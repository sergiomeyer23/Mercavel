import type { ReactNode } from 'react'

interface ChipProps {
  ativo: boolean
  onClick: () => void
  children: ReactNode
}

export default function Chip({ ativo, onClick, children }: ChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={
        'inline-flex min-h-[44px] items-center rounded-full px-3.5 py-2 text-sm font-semibold ' +
        (ativo ? 'bg-marca-500 text-tinta-900' : 'bg-gray-100 text-gray-600 hover:bg-gray-200')
      }
    >
      {children}
    </button>
  )
}
