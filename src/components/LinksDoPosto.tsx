import { linkGoogleMaps, linkWaze } from '../postos'

// as cores ficam escritas por extenso: o Tailwind só gera a classe que aparece no código
const BOTOES = {
  bomba:
    'inline-flex items-center rounded-lg border border-bomba-300 bg-white px-3 py-1.5 text-xs font-semibold text-bomba-700 transition hover:border-bomba-400 hover:bg-bomba-50',
  farma:
    'inline-flex items-center rounded-lg border border-farma-300 bg-white px-3 py-1.5 text-xs font-semibold text-farma-700 transition hover:border-farma-400 hover:bg-farma-50',
}

// os dois botões que levam ao posto ou à farmácia: o link abre o app do mapa no celular e o site no computador
export default function LinksDoPosto({
  posto,
  cor = 'bomba',
}: {
  posto: { nome: string; endereco: string; bairro?: string }
  cor?: keyof typeof BOTOES
}) {
  const botao = BOTOES[cor]
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <a href={linkGoogleMaps(posto)} target="_blank" rel="noopener noreferrer" className={botao}>
        Google Maps<span className="sr-only"> — {posto.nome} (abre em outra aba)</span>
      </a>
      <a href={linkWaze(posto)} target="_blank" rel="noopener noreferrer" className={botao}>
        Waze<span className="sr-only"> — {posto.nome} (abre em outra aba)</span>
      </a>
    </div>
  )
}
