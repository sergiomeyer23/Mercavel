import { Link } from '../../navegacao'
import { LINK_AVISAR_ERRO } from '../../contato'
import { IconeInfo } from './Icones'

// Transparência: de onde vem cada preço, numa barra discreta, e os links que o rodapé das outras páginas tem.
export default function RodapeDoPortal() {
  return (
    <footer className="mt-10 sm:mt-14">
      <p className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#0f1518]/80 px-4 py-3 text-sm leading-relaxed text-slate-300">
        <IconeInfo className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Fontes oficiais: sites dos mercados • pesquisa semanal da ANP nos postos • farmácias e envios da comunidade •
          cada preço mostra a data da coleta.
        </span>
      </p>
      <p className="mt-4 text-sm leading-relaxed text-slate-300">
        Os preços de supermercado são coletados automaticamente nos sites dos mercados: são preços de e-commerce, não da
        loja física.
      </p>
      <p className="mt-2 text-sm leading-relaxed text-slate-300">
        Vídeo de fundo montado com fotos de Cascavel do Wikimedia Commons: Fabio Covaleski (CC BY-SA 4.0), Claiton Biaggi
        (domínio público) e o usuário 7246301@N05 do Flickr (CC BY-SA 2.0).
      </p>
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <a href={LINK_AVISAR_ERRO} className="font-semibold text-slate-200 underline hover:text-white">
          Avisar um erro
        </a>
        <Link to="/privacidade" className="text-slate-200 underline hover:text-white">
          Privacidade
        </Link>
      </p>
    </footer>
  )
}
