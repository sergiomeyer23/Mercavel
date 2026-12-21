import { useEffect, useRef } from 'react'

// foto do produto em tela cheia, por cima de tudo, num <dialog> nativo aberto como modal.
// o navegador cuida de foco preso, página inerte, Esc, gesto de voltar e devolver o foco ao botão que abriu.
// fecha no botão, clicando fora (closedby="any") ou com Esc. guia: modern-web-guidance, ui-components/dialog.
export default function VisualizadorFoto({
  imagem,
  nome,
  onFechar,
}: {
  imagem: string
  nome: string
  onFechar: () => void
}) {
  const dialogo = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const el = dialogo.current
    if (!el) return
    if (!el.open) el.showModal()

    // fallback: Safari ainda não conhece closedby, então o clique fora é tratado aqui.
    // usa a posição do ponteiro (não event.target) e exige apertar e soltar fora, pra um arrasto de seleção não fechar.
    if ('closedBy' in HTMLDialogElement.prototype) return
    const fora = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
    }
    let apertouFora = false
    const aoApertar = (e: PointerEvent) => {
      apertouFora = fora(e)
    }
    const aoSoltar = (e: PointerEvent) => {
      if (apertouFora && fora(e)) el.close()
    }
    el.addEventListener('pointerdown', aoApertar)
    el.addEventListener('pointerup', aoSoltar)
    return () => {
      el.removeEventListener('pointerdown', aoApertar)
      el.removeEventListener('pointerup', aoSoltar)
    }
  }, [])

  return (
    <dialog
      ref={dialogo}
      aria-label={`Foto de ${nome}`}
      closedby="any"
      onClose={onFechar}
      className="visualizador m-auto bg-transparent p-4 text-white"
    >
      <form method="dialog" className="mb-2 flex justify-end">
        <button type="submit" autoFocus className="rounded-full bg-white px-3 py-1.5 text-sm font-bold text-gray-800">
          ✕ Fechar
        </button>
      </form>
      <img
        src={imagem}
        alt={nome}
        className="mx-auto max-h-[70vh] max-w-[calc(100vw-5rem)] rounded-2xl bg-white object-contain"
      />
      <p className="mt-3 text-center text-sm text-white/80">{nome}</p>
    </dialog>
  )
}
