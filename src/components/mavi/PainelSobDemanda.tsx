'use client'

import dynamic from 'next/dynamic'

interface PropsPainelSobDemanda {
  aoFechar: () => void
  focarCampo: boolean
}

// O widget está em todas as páginas e o painel pesa ~140 KB de JavaScript: só baixa quem abre a Mavi.
// A lista funciona offline, então falhar no download não pode derrubar a página.
export const PainelSobDemanda = dynamic<PropsPainelSobDemanda>(
  () =>
    import('./MaviAssistente').then(
      (modulo) => modulo.PainelMavi,
      () => PainelIndisponivel,
    ),
  { ssr: false, loading: () => <p className="p-6 text-slate-700">Abrindo a Mavi…</p> },
)

function PainelIndisponivel({ aoFechar }: PropsPainelSobDemanda) {
  return (
    <div role="alert" className="p-6">
      <p className="text-base leading-relaxed text-slate-800">
        Não consegui abrir a Mavi agora. Confira a internet e recarregue a página para tentar de novo.
      </p>
      <button
        type="button"
        onClick={aoFechar}
        aria-label="Fechar a Mavi"
        className="mt-4 min-h-[48px] rounded-xl bg-marca-500 px-5 py-2.5 font-bold text-tinta-900 hover:bg-marca-400"
      >
        Fechar
      </button>
    </div>
  )
}
