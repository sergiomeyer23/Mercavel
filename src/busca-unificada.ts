// Busca única do site: a mesma palavra procura em supermercados (Mercavel), postos (BombaVel) e
// farmácias (Medivel). Supermercado e farmácia já têm a sua busca (`products` na página e a API
// /api/medivel-precos); aqui fica só a parte de combustível, que o site não tinha.
import { precosAtuais } from './postos'
import type { Posto } from './postos'
import { semAcento } from './utils'

// o que a pessoa digita nem sempre é o nome do CSV da ANP: "álcool" é etanol, "botijão" é GLP
const SINONIMOS: Record<string, string> = {
  ETANOL: 'alcool',
  GLP: 'gas de cozinha botijao gas',
  'GASOLINA COMUM': 'gasolina comum',
  'GASOLINA ADITIVADA': 'gasolina aditivada',
}

function textoDoPosto(p: Posto): string {
  return semAcento(`${p.combustivel} ${SINONIMOS[p.combustivel] ?? ''} ${p.nome} ${p.bandeira} ${p.bairro ?? ''}`)
}

/**
 * Preços vigentes de combustível que combinam com o termo: todas as palavras precisam aparecer no
 * combustível, no nome do posto, na bandeira ou no bairro (em qualquer ordem, sem acento).
 * Ordem: combustível e, dentro dele, do mais barato pro mais caro. Termo vazio não acha nada.
 */
export function buscarCombustiveis(postos: Posto[], termo: string): Posto[] {
  const palavras = semAcento(termo.trim()).split(/\s+/).filter(Boolean)
  if (palavras.length === 0) return []
  return precosAtuais(postos)
    .filter((p) => {
      const texto = textoDoPosto(p)
      return palavras.every((w) => texto.includes(w))
    })
    .sort((a, b) => a.combustivel.localeCompare(b.combustivel, 'pt-BR') || a.preco - b.preco)
}

/** O mais barato de cada combustível entre os achados (a visão resumida da busca única). */
export function maisBaratoDeCadaCombustivel(achados: Posto[]): Posto[] {
  const menor = new Map<string, Posto>()
  for (const p of achados) {
    const atual = menor.get(p.combustivel)
    if (!atual || p.preco < atual.preco) menor.set(p.combustivel, p)
  }
  return [...menor.values()].sort((a, b) => a.combustivel.localeCompare(b.combustivel, 'pt-BR'))
}

export type Vista = 'todas' | 'mercavel' | 'bombavel' | 'medivel'
const VISTAS: Vista[] = ['todas', 'mercavel', 'bombavel', 'medivel']

/** Qual aba da busca abrir: sem termo só o supermercado faz sentido; com termo, a da URL ou "todas". */
export function vistaDaBusca(termo: string, parametro: string | null): Vista {
  if (!termo.trim()) return 'mercavel'
  return VISTAS.includes(parametro as Vista) ? (parametro as Vista) : 'todas'
}
