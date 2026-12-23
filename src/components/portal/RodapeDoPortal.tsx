import { Link } from '../../navegacao'
import { LINK_AVISAR_ERRO } from '../../contato'
import { IconeInfo } from './Icones'
import BrandLogo from '../brand/BrandLogo'

// Transparência: de onde vem cada preço, numa barra discreta, e os links que o rodapé das outras páginas tem.
export default function RodapeDoPortal({ comVideo = true }: { comVideo?: boolean }) {
  return (
    <footer className="mt-10 sm:mt-14">
      <p className="flex items-start gap-2 rounded-xl border border-white/10 bg-[#0f1518]/80 px-4 py-3 text-sm leading-relaxed text-slate-300">
        <IconeInfo className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Fontes oficiais: sites dos mercados • pesquisa semanal da ANP nos postos • farmácias e envios da
          comunidade • cada preço mostra a data da coleta.
        </span>
      </p>
      <div className="mt-4 space-y-3 rounded-xl border border-amber-300/50 bg-[#0f1518]/90 px-4 py-4 text-base leading-relaxed text-white">
        <p>
          <strong className="font-bold text-amber-200">
            Os preços de supermercado são coletados automaticamente nos sites dos mercados:
          </strong>{' '}
          são preços de e-commerce, não da loja física. Quando o preço de clube vem do encarte da loja física,
          o produto avisa.
        </p>
        <p>
          <strong className="font-bold text-amber-200">Fotos das lojas:</strong> imagens do Google Maps de
          estabelecimentos de Cascavel, com os direitos do Google e de quem as enviou.
          {comVideo && ' O vídeo de fundo usa fotos do Wikimedia Commons (licenças livres).'}{' '}
          <Link to="/creditos" className="font-semibold underline hover:text-amber-200">
            Créditos das imagens
          </Link>
          .
        </p>
      </div>
      <BrandLogo brand="mercavel" size={32} className="mt-6" />
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-base">
        <a href={LINK_AVISAR_ERRO} className="font-bold text-white underline">
          Avisar um erro
        </a>
        <Link to="/privacidade" className="text-white underline">
          Privacidade
        </Link>
      </p>
    </footer>
  )
}
