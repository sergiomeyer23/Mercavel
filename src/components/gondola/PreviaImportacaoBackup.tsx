'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { registrarEvento } from '../../eventos'
import {
  assinarHashBackup,
  decodificarBackupLista,
  limparHashBackupDaUrl,
  obterHashBackupCliente,
  obterHashBackupServidor,
} from '../../gondola/backup'
import type { BackupListaDecodificado } from '../../gondola/backup'
import { formatarDataHora } from '../../gondola/formatar-data-hora'
import { importarListaBackupNoStore } from '../../gondola/store'
import { LIMITES_COMPRA } from '../../gondola/tipos'

interface Props {
  /** Recebe o aviso pronto depois que a nova lista foi criada e selecionada. */
  aoImportar: (aviso: string) => void
}

/** Link de backup aberto em /lista: mostra o que há nele antes de criar a nova lista. */
export default function PreviaImportacaoBackup({ aoImportar }: Props) {
  const hashAtual = useSyncExternalStore(assinarHashBackup, obterHashBackupCliente, obterHashBackupServidor)
  const resultadoImportacao = useMemo(() => decodificarBackupLista(hashAtual), [hashAtual])
  const ultimoHashPreviaRegistrado = useRef<string | null>(null)
  const [erroImportacaoLimite, setErroImportacaoLimite] = useState<string | null>(null)

  useEffect(() => {
    if (
      resultadoImportacao.tipo === 'valido' &&
      hashAtual &&
      ultimoHashPreviaRegistrado.current !== hashAtual
    ) {
      ultimoHashPreviaRegistrado.current = hashAtual
      registrarEvento('backup_lista_previa_aberta')
    }
  }, [resultadoImportacao, hashAtual])

  function confirmarImportacaoBackup(backup: BackupListaDecodificado) {
    setErroImportacaoLimite(null)
    const criada = importarListaBackupNoStore(backup.nome, backup.itens)
    if (!criada) {
      setErroImportacaoLimite(
        `Você já atingiu o limite de ${LIMITES_COMPRA.maxListas} listas salvas. Exclua uma lista antiga antes de importar.`,
      )
      return
    }
    limparHashBackupDaUrl()
    registrarEvento('backup_lista_importada')
    aoImportar(
      `Lista "${criada.nome}" importada como nova lista (${criada.itens.length} ${criada.itens.length === 1 ? 'item' : 'itens'}). Suas outras listas foram mantidas.`,
    )
  }

  function cancelarImportacaoBackup() {
    setErroImportacaoLimite(null)
    limparHashBackupDaUrl()
  }

  if (resultadoImportacao.tipo === 'erro') {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
      >
        <div>
          <p className="font-bold">Não foi possível abrir o link de backup</p>
          <p className="mt-0.5 text-xs text-red-800">{resultadoImportacao.mensagem}</p>
        </div>
        <button
          type="button"
          onClick={cancelarImportacaoBackup}
          className="min-h-[44px] shrink-0 rounded-xl border border-red-300 bg-white px-3 text-xs font-bold text-red-900 hover:bg-red-100"
        >
          Fechar
        </button>
      </div>
    )
  }
  if (resultadoImportacao.tipo !== 'valido') return null

  const { backup } = resultadoImportacao
  return (
    <section
      role="region"
      aria-label="Prévia do backup da lista"
      className="rounded-2xl border-2 border-marca-500 bg-white p-4 shadow-sm sm:p-5"
    >
      <p className="text-xs font-bold uppercase tracking-wide text-marca-800">
        Backup de lista encontrado no link
      </p>
      <h2 className="mt-1 text-lg font-extrabold text-tinta-900">{backup.nome}</h2>
      <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
        <div>
          <dt className="inline font-semibold text-slate-500">Data do backup: </dt>
          <dd className="inline font-semibold tabular-nums">{formatarDataHora(backup.criadoEm)}</dd>
        </div>
        <div>
          <dt className="inline font-semibold text-slate-500">Total: </dt>
          <dd className="inline font-semibold tabular-nums">
            {backup.totalItens} {backup.totalItens === 1 ? 'item' : 'itens'}
          </dd>
        </div>
        <div>
          <dt className="inline font-semibold text-slate-500">Pendentes: </dt>
          <dd className="inline font-semibold tabular-nums">{backup.qtdPendentes}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-slate-600">
        Ao importar, uma nova lista será criada neste aparelho. Suas listas atuais não serão substituídas nem
        alteradas.
      </p>
      {erroImportacaoLimite && (
        <p
          role="alert"
          className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800"
        >
          {erroImportacaoLimite}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => confirmarImportacaoBackup(backup)}
          className="min-h-[44px] rounded-xl bg-marca-500 px-4 text-sm font-bold text-tinta-900 transition hover:bg-marca-400"
        >
          Importar como nova lista
        </button>
        <button
          type="button"
          onClick={cancelarImportacaoBackup}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancelar
        </button>
      </div>
    </section>
  )
}
