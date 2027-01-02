'use client'

import { useState } from 'react'
import { registrarEvento } from '../eventos'
import { codificarBackupLista } from './backup'
import type { ListaSalva } from './tipos'

export interface BackupGerado {
  listaId: string
  nomeLista: string
  url: string
  totalItens: number
  feedbackCopia: string | null
}

export interface BackupDaLista {
  backupGerado: BackupGerado | null
  gerarBackup: () => BackupGerado | null
  copiarLink: (url: string) => Promise<void>
  compartilharLink: (url: string) => Promise<void>
  fecharBackup: () => void
}

/** Link de backup da lista ativa: tudo viaja no fragmento da URL, nada vai ao servidor. */
export function useBackupLista(lista: ListaSalva | undefined): BackupDaLista {
  const [backupGerado, setBackupGerado] = useState<BackupGerado | null>(null)

  function avisar(feedbackCopia: string) {
    setBackupGerado((atual) => (atual ? { ...atual, feedbackCopia } : null))
  }

  function gerarBackup(): BackupGerado | null {
    if (!lista || lista.itens.length === 0) return null
    const gerado = codificarBackupLista(lista, window.location.origin)
    const novo: BackupGerado = {
      listaId: lista.id,
      nomeLista: lista.nome,
      url: gerado.url,
      totalItens: gerado.totalItens,
      feedbackCopia: null,
    }
    setBackupGerado(novo)
    registrarEvento('backup_lista_gerado')
    return novo
  }

  async function copiarLink(url: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
        avisar('Link de backup copiado! Guarde em um lugar seguro.')
        return
      }
    } catch {
      // Sem permissão de área de transferência: o campo com o link continua na tela.
    }
    avisar('Selecione e copie o link no campo abaixo.')
  }

  async function compartilharLink(url: string) {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Backup da lista no Mercavel',
          text: 'Link de backup da minha lista de compras no Mercavel:',
          url,
        })
        avisar('Link compartilhado.')
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return
      }
    }
    await copiarLink(url)
  }

  return {
    backupGerado,
    gerarBackup,
    copiarLink,
    compartilharLink,
    fecharBackup: () => setBackupGerado(null),
  }
}
