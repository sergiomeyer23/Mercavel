import { linkGoogleMaps, linkWaze } from '../postos'

// os dois botões que levam ao posto: o link abre o app do mapa no celular e o site no computador
export default function LinksDoPosto({ posto }: { posto: { nome: string; endereco: string; bairro?: string } }) {
  const botao =
    'inline-flex items-center rounded-lg border border-bomba-300 bg-white px-3 py-1.5 text-xs font-semibold text-bomba-700 transition hover:border-bomba-400 hover:bg-bomba-50'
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
