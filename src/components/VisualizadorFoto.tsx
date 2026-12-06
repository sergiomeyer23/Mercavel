import { useEffect } from 'react'

// foto do produto em tela cheia, por cima de tudo. Fecha no botão, clicando fora ou com Esc.
export default function VisualizadorFoto({
  imagem,
  nome,
  onFechar,
}: {
  imagem: string
  nome: string
  onFechar: () => void
}) {
  useEffect(() => {
    const fechar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') onFechar()
    }
    window.addEventListener('keydown', fechar)
    return () => window.removeEventListener('keydown', fechar)
  }, [onFechar])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Foto de ${nome}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      onClick={onFechar}
    >
      <button
        type="button"
        onClick={onFechar}
        className="absolute right-4 top-4 rounded-full bg-white px-3 py-1.5 text-sm font-bold text-gray-800"
      >
        ✕ Fechar
      </button>
      <img
        src={imagem}
        alt={nome}
        className="max-h-[85vh] max-w-[92vw] rounded-2xl bg-white object-contain"
        onClick={(evento) => evento.stopPropagation()}
      />
      <p className="absolute bottom-4 left-0 right-0 text-center text-sm text-white/80">{nome}</p>
    </div>
  )
}
