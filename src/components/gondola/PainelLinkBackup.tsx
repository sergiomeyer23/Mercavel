'use client'

import type { BackupDaLista, BackupGerado } from '../../gondola/use-backup-lista'

interface Props {
  backup: BackupGerado
  acoes: Pick<BackupDaLista, 'copiarLink' | 'compartilharLink' | 'fecharBackup'>
}

export default function PainelLinkBackup({ backup, acoes }: Props) {
  return (
    <section
      role="region"
      aria-label="Link de backup desta lista"
      className="rounded-2xl border border-marca-300 bg-marca-50/70 p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-tinta-900">
            Backup da lista &quot;{backup.nomeLista}&quot; ({backup.totalItens}{' '}
            {backup.totalItens === 1 ? 'item' : 'itens'})
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-700">
            Este link salva apenas esta lista (não inclui outras listas nem o histórico) dentro do próprio
            endereço, sem enviar ao servidor.{' '}
            <strong className="font-semibold text-tinta-900">
              Atenção: quem tiver este link consegue ver os itens desta lista.
            </strong>
          </p>
        </div>
        <button
          type="button"
          onClick={acoes.fecharBackup}
          className="min-h-[44px] px-2 text-xs font-bold text-slate-600 underline"
        >
          Fechar
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void acoes.compartilharLink(backup.url)}
          className="min-h-[44px] rounded-xl bg-marca-500 px-4 text-xs font-bold text-tinta-900 hover:bg-marca-400"
        >
          Compartilhar link
        </button>
        <button
          type="button"
          onClick={() => void acoes.copiarLink(backup.url)}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-tinta-900 hover:border-marca-500 hover:bg-white"
        >
          Copiar link
        </button>
      </div>

      {backup.feedbackCopia && (
        <p role="status" className="mt-2 text-xs font-semibold text-marca-900">
          {backup.feedbackCopia}
        </p>
      )}

      <label htmlFor="gondola-link-backup" className="sr-only">
        Endereço do backup desta lista
      </label>
      <input
        id="gondola-link-backup"
        type="text"
        readOnly
        value={backup.url}
        onFocus={(e) => e.currentTarget.select()}
        className="mt-2 min-h-[40px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs text-slate-700"
      />
    </section>
  )
}
