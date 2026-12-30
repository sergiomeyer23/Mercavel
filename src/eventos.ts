// Instrumentação enxuta dos eventos principais da home.
// Em produção na Vercel, envia para window.va (Vercel Web Analytics, sem cookies).
// Em testes/auditoria local, dispara CustomEvent('mercavel:evento') e grava em
// window.__mercavelEventos quando o teste inicializa o buffer.

export const NOMES_EVENTOS = [
  'busca_feita',
  'atalho_tocado',
  'produto_adicionado_cesta',
  'compartilhamento_whatsapp',
  'clique_combustivel',
  'clique_farmacia',
  'backup_lista_gerado',
  'backup_lista_previa_aberta',
  'backup_lista_importada',
  'mavi_aberta',
  'mavi_mensagem_enviada',
  'mavi_lista_montada',
  'mavi_opcao_escolhida',
] as const

export type NomeEvento = (typeof NOMES_EVENTOS)[number]
export type DadosEvento = Record<string, string | number | boolean>

export interface RegistroEvento {
  nome: NomeEvento
  dados?: DadosEvento
  em: number
}

interface JanelaComAnalytics extends Window {
  va?: (comando: 'event', payload: { name: string; data?: DadosEvento }) => void
  __mercavelEventos?: RegistroEvento[]
}

export function registrarEvento(nome: NomeEvento, dados?: DadosEvento): void {
  if (typeof window === 'undefined') return
  const w = window as JanelaComAnalytics
  try {
    if (typeof w.va === 'function') {
      w.va('event', dados ? { name: nome, data: dados } : { name: nome })
    }
  } catch {
    // falha no analytics nunca pode interromper a navegação da pessoa
  }
  if (Array.isArray(w.__mercavelEventos)) {
    w.__mercavelEventos.push({ nome, dados, em: Date.now() })
  }
  window.dispatchEvent(new CustomEvent('mercavel:evento', { detail: { nome, dados } }))
}
