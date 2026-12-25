// Sincronização offline-first e idempotente das compras fechadas com o Supabase.
// Fechar a compra sempre salva localmente primeiro; o envio anônimo acontece em
// segundo plano via RPC atômica `registrar_compra_fechada` (idempotente por `client_uuid`).

import { clienteSupabase, supabaseAtivo } from '../colaboracao/supabase'
import {
  atualizarStatusSyncNoHistorico,
  enfileirarSync,
  lerFilaSync,
  registrarCompraNoHistorico,
  removerDaFilaSync,
} from './armazenamento'
import type { StorageLike } from './armazenamento'
import { validarPayloadCompra } from './calculos'
import type { CompraFechada, PayloadCompraSupabase } from './tipos'

export type ResultadoEnvioRemoto =
  | { ok: true; duplicado?: boolean }
  | { ok: false; permanente?: boolean; motivo: string }

export type TransporteCompra = (payload: PayloadCompraSupabase) => Promise<ResultadoEnvioRemoto>

export interface ResultadoSyncFila {
  enviadas: number
  pendentes: number
  modo: 'remoto' | 'offline' | 'local'
}

export async function enviarCompraViaSupabase(payload: PayloadCompraSupabase): Promise<ResultadoEnvioRemoto> {
  const cliente = clienteSupabase()
  if (!cliente) return { ok: false, motivo: 'supabase_inativo' }
  try {
    const { data, error } = await cliente.rpc('registrar_compra_fechada', payload)
    if (error) {
      // 23505 = unique_violation no client_uuid: já foi gravada anteriormente (idempotência)
      if (error.code === '23505') return { ok: true, duplicado: true }
      return { ok: false, motivo: error.message || 'erro_supabase' }
    }
    const resp = data as { ok?: boolean; duplicado?: boolean } | null
    return { ok: true, duplicado: Boolean(resp?.duplicado) }
  } catch (erro) {
    return { ok: false, motivo: erro instanceof Error ? erro.message : 'erro_rede' }
  }
}

let syncEmAndamento: Promise<ResultadoSyncFila> | null = null

export async function sincronizarFilaPendente(opts?: {
  storage?: StorageLike | null
  transporte?: TransporteCompra
  online?: boolean
  remotoAtivo?: boolean
}): Promise<ResultadoSyncFila> {
  const executar = async (): Promise<ResultadoSyncFila> => {
    const storage = opts?.storage
    const fila = lerFilaSync(storage)
    const remotoAtivo = opts?.remotoAtivo ?? (opts?.transporte ? true : supabaseAtivo())

    if (!remotoAtivo) {
      for (const item of fila) {
        atualizarStatusSyncNoHistorico(item.clientUuid, 'local', storage)
      }
      return { enviadas: 0, pendentes: fila.length, modo: 'local' }
    }

    const estaOnline =
      opts?.online ?? (typeof navigator === 'undefined' ? true : navigator.onLine !== false)
    if (!estaOnline) {
      return { enviadas: 0, pendentes: fila.length, modo: 'offline' }
    }

    const transporte = opts?.transporte ?? enviarCompraViaSupabase
    let enviadas = 0

    for (const compra of fila) {
      const validacao = validarPayloadCompra(compra)
      if (!validacao.ok) {
        // Payload corrompido nunca vai passar no servidor: tira da fila pra não travar os próximos
        removerDaFilaSync(compra.clientUuid, storage)
        atualizarStatusSyncNoHistorico(compra.clientUuid, 'local', storage)
        continue
      }
      const res = await transporte(validacao.payload)
      if (res.ok) {
        removerDaFilaSync(compra.clientUuid, storage)
        atualizarStatusSyncNoHistorico(compra.clientUuid, 'sincronizada', storage)
        enviadas++
      } else if (res.permanente) {
        removerDaFilaSync(compra.clientUuid, storage)
        atualizarStatusSyncNoHistorico(compra.clientUuid, 'local', storage)
      }
      // Erro transitório (rede/5xx): mantém na fila para tentar de novo na próxima abertura ou reconexão
    }

    return { enviadas, pendentes: lerFilaSync(storage).length, modo: 'remoto' }
  }

  // Sem lock global quando chamado em testes com storage injetado; no navegador evita envios paralelos duplicados
  if (opts?.storage !== undefined || opts?.transporte !== undefined) {
    return executar()
  }
  if (!syncEmAndamento) {
    syncEmAndamento = executar().finally(() => {
      syncEmAndamento = null
    })
  }
  return syncEmAndamento
}

/**
 * Fluxo completo de fechamento local-first:
 * 1) Grava no histórico privado local (garantido e imediato);
 * 2) Enfileira na fila idempotente de sincronização;
 * 3) Tenta sincronizar em segundo plano (nunca falha o fechamento se estiver offline ou sem Supabase).
 */
export async function salvarEEnfileirarCompra(
  compra: CompraFechada,
  opts?: {
    storage?: StorageLike | null
    transporte?: TransporteCompra
    online?: boolean
    remotoAtivo?: boolean
  },
): Promise<{ compra: CompraFechada; sync: ResultadoSyncFila }> {
  const remotoAtivo = opts?.remotoAtivo ?? (opts?.transporte ? true : supabaseAtivo())
  const inicial: CompraFechada = {
    ...compra,
    statusSync: remotoAtivo ? 'pendente' : 'local',
  }
  registrarCompraNoHistorico(inicial, opts?.storage)
  enfileirarSync(inicial, opts?.storage)
  const sync = await sincronizarFilaPendente(opts)
  const finalStatus = sync.pendentes === 0 && sync.modo === 'remoto' ? 'sincronizada' : inicial.statusSync
  return {
    compra: { ...inicial, statusSync: finalStatus },
    sync,
  }
}
