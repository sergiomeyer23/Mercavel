import type { Metadata } from 'next'
import { FOTOS, FOTOS_DO_VIDEO } from '../../imagens'

export const metadata: Metadata = {
  title: 'Créditos das imagens - Mercavel',
  description: 'Autoria e licença das fotos que ilustram o Mercavel (Google Maps e Wikimedia Commons).',
  alternates: { canonical: '/creditos' },
}

const ligacao = 'font-semibold text-marca-700 underline'

export default function Pagina() {
  const fotos = Object.values(FOTOS)
  return (
    <article className="mx-auto max-w-2xl space-y-6 text-sm leading-relaxed text-gray-700">
      <header>
        <h1 className="text-2xl font-extrabold text-gray-900">Créditos das imagens</h1>
        <p className="mt-1 text-gray-500">
          As fotos das lojas são imagens do Google Maps de estabelecimentos de Cascavel, com os direitos do Google e dos
          colaboradores que as enviaram; cada uma leva à ficha do lugar no Maps. O vídeo da página inicial usa fotos do
          Wikimedia Commons, com licença livre. Quando uma foto é de outro lugar, ela só ilustra o assunto e fica marcada
          como ilustrativa. As marcas e fachadas são de seus donos; o Mercavel não tem relação com eles.
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-gray-900">Fotos das páginas</h2>
        <ul className="space-y-3">
          {fotos.map((f) => (
            <li key={f.fonte} className="rounded-xl border border-gray-200 bg-white p-3">
              <p className="font-semibold text-gray-900">
                {f.legenda}
                {f.ilustrativa ? ' (ilustrativa)' : ''}
              </p>
              <p>
                {f.autor} · {f.licenca} ·{' '}
                <a href={f.fonte} className={ligacao} target="_blank" rel="noopener noreferrer">
                  ver no Google Maps
                </a>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-gray-900">Vídeo de fundo da página inicial</h2>
        <p>
          O vídeo é uma montagem com movimento suave de câmera feita com estas fotos de Cascavel. Como adapta obras sob
          CC BY-SA, ele segue a mesma licença.
        </p>
        <ul className="space-y-3">
          {FOTOS_DO_VIDEO.map((f) => (
            <li key={f.fonte} className="rounded-xl border border-gray-200 bg-white p-3">
              <p className="font-semibold text-gray-900">{f.legenda}</p>
              <p>
                Autor: {f.autor} · Licença: {f.licenca} ·{' '}
                <a href={f.fonte} className={ligacao} target="_blank" rel="noopener noreferrer">
                  ver no Commons
                </a>
              </p>
            </li>
          ))}
        </ul>
      </section>
    </article>
  )
}
