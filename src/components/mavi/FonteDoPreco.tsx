import { formatarCentavos, formatarDataColeta } from '../../mavi/cliente'
import type { OfertaCard } from '../../mavi/contratos'

export function FonteDoPreco({ oferta }: { oferta: OfertaCard }) {
  return (
    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
      Fonte: {oferta.fonte} · coletado em {formatarDataColeta(oferta.coletadoEm)}
      {oferta.coletaAntiga ? ' (coleta antiga)' : ''}
      {oferta.precoClubeCentavos !== null && (
        <>
          {' '}
          · clube {oferta.clubeNome ?? ''}: {formatarCentavos(oferta.precoClubeCentavos)} (fora do total
          padrão)
        </>
      )}
      {oferta.fonteUrl && (
        <>
          {' '}
          ·{' '}
          <a
            href={oferta.fonteUrl}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-mavi-escuro underline"
          >
            ver na loja
          </a>
        </>
      )}
    </p>
  )
}
