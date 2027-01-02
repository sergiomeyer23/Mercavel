import Link from 'next/link'
import { formatarCentavos, formatarDataColeta } from '../../mavi/cliente'
import type { CardMavi } from '../../mavi/contratos'
import { FonteDoPreco } from './FonteDoPreco'

const CARTAO = 'mr-auto w-full rounded-[20px] border p-4 shadow-sm'
const CARTAO_BRANCO = `${CARTAO} border-mavi-borda bg-white`

interface PropsCardExtra {
  card: CardMavi
  aoEscolher: (linhaId: string, produtoId: string) => void
}

export function CardExtra({ card, aoEscolher }: PropsCardExtra) {
  if (card.tipo === 'opcoes_item') {
    return (
      <div className={`${CARTAO} border-mavi-borda bg-mavi-suave`}>
        <p className="text-sm font-extrabold text-mavi-texto">Qual você quer?</p>
        <div className="mt-2 flex flex-col gap-2">
          {card.opcoes.map((opcao) => (
            <button
              key={opcao.produtoId}
              type="button"
              onClick={() => aoEscolher(card.linhaId, opcao.produtoId)}
              className="min-h-[52px] rounded-xl border border-mavi-borda bg-white px-3.5 py-2.5 text-left hover:border-mavi-primario"
            >
              <span className="block text-sm font-bold leading-snug text-mavi-texto">{opcao.rotulo}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  if (card.tipo === 'produto') {
    return (
      <div className={CARTAO_BRANCO}>
        <p className="font-extrabold leading-snug text-mavi-texto">{card.produto.nome}</p>
        <ul className="mt-3 flex flex-col gap-2">
          {card.ofertas.map((oferta) => (
            <li key={`${oferta.mercadoId}-${oferta.produtoId}`} className="rounded-xl bg-slate-50 px-3 py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-semibold text-slate-700">{oferta.mercadoNome}</span>
                <strong className="text-mavi-texto">{formatarCentavos(oferta.precoCentavos)}</strong>
              </div>
              <FonteDoPreco oferta={oferta} />
            </li>
          ))}
        </ul>
      </div>
    )
  }

  if (card.tipo === 'maiores_diferencas') {
    return (
      <div className={CARTAO_BRANCO}>
        <p className="font-extrabold text-mavi-texto">Maiores diferenças de hoje</p>
        <ul className="mt-3 flex flex-col gap-3">
          {card.itens.map((item) => (
            <li key={item.produtoId} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
              <p className="text-sm font-bold leading-snug text-mavi-texto">{item.nome}</p>
              <p className="mt-1 text-sm text-slate-700">
                {formatarCentavos(item.menor.precoCentavos)} no {item.menor.mercadoNome} ×{' '}
                {formatarCentavos(item.maior.precoCentavos)} no {item.maior.mercadoNome}
              </p>
              <p className="text-sm font-extrabold text-mavi-escuro">
                Diferença de {formatarCentavos(item.diferencaCentavos)}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Coletas em {formatarDataColeta(item.menor.coletadoEm)} e{' '}
                {formatarDataColeta(item.maior.coletadoEm)} · fontes: {item.menor.fonte} e {item.maior.fonte}
              </p>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  if (card.tipo === 'faq') {
    return (
      <div className={CARTAO_BRANCO}>
        <p className="text-[15px] leading-relaxed text-slate-800">{card.texto}</p>
        {card.links.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {card.links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="inline-flex min-h-[44px] items-center rounded-full border border-mavi-borda bg-mavi-suave px-3.5 py-2 text-sm font-bold text-mavi-escuro"
              >
                {link.rotulo}
              </Link>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (card.tipo === 'modo_manual') {
    return (
      <div className={`${CARTAO} border-amber-200 bg-amber-50`}>
        <p className="font-extrabold text-mavi-texto">Modo manual</p>
        <p className="mt-1 text-sm leading-relaxed text-slate-700">
          A conversa está descansando, mas nada se perdeu: sua lista continua guardada e a busca do Mercavel
          funciona normalmente.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href="/busca"
            className="inline-flex min-h-[44px] items-center rounded-full bg-mavi-primario px-4 py-2 text-sm font-bold text-white"
          >
            Buscar produto
          </Link>
          <Link
            href="/lista"
            className="inline-flex min-h-[44px] items-center rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-mavi-texto"
          >
            Montar na mão
          </Link>
        </div>
      </div>
    )
  }

  return null
}
