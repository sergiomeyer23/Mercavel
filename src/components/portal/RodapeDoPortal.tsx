import { Link } from '../../navegacao'
import BrandLogo from '../brand/BrandLogo'

const LINKS_RODAPE = [
  { to: '/lista', texto: 'Lista' },
  { to: '/dashboard', texto: 'Economia' },
  { to: '/contribuir', texto: 'Contribuir' },
  { to: '/bomba', texto: 'Combustível' },
  { to: '/medivel', texto: 'Farmácia' },
]

export default function RodapeDoPortal({ comVideo: _comVideo }: { comVideo?: boolean }) {
  void _comVideo
  return (
    <footer className="border-t border-slate-200 bg-white py-8">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <BrandLogo brand="mercavel" size={28} theme="light" />
        <nav aria-label="Rodapé" className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
          {LINKS_RODAPE.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-tinta-900 underline decoration-slate-300 underline-offset-4 hover:text-marca-700 hover:decoration-marca-500"
            >
              {l.texto}
            </Link>
          ))}
        </nav>
        <p className="mt-4 text-xs text-slate-600">
          Mercavel é feito em Cascavel por{' '}
          <a
            href="https://sergiomeyer.com.br"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-tinta-900 underline underline-offset-2 hover:text-marca-700"
          >
            Sérgio Meyer
          </a>
          .
        </p>
      </div>
    </footer>
  )
}
