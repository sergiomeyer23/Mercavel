// Carne vendida por quilo (src/data/carnes.json, gerado por scripts/montar-carnes.mjs).
import dados from './data/carnes.json'
import { semAcento } from './utils'
import type { ModoClube } from './calculos'

export interface OfertaDeCarne {
  mercado: string
  nome: string
  precoKg: number
  clubeKg?: number
  link?: string
  // só na loja lida aos poucos (Muffatão): a data deste preço
  coletadoEm?: string
}

export interface Corte {
  animal: string
  corte: string
  ofertas: OfertaDeCarne[]
}

export const cortes: Corte[] = dados.cortes
export const coletasDasCarnes: Record<string, string> = dados.coletas

// jeitos de chamar que nao estao no nome do corte
const APELIDOS: Record<string, string> = {
  Boi: 'bovino bovina',
  Porco: 'suino suina',
  Alcatra: 'miolo bombom',
  Contrafilé: 'contra file',
  Fraldinha: 'fralda',
  'Carne moída': 'moido',
  'Filé de peito': 'frango',
}

const palavrasDe = (texto: string) => semAcento(texto).split(/[^a-z]+/).filter((p) => p && !['de', 'da', 'do', 'e', 'com'].includes(p))

const vocabulario = (c: Corte) => palavrasDe(`carne carnes ${c.animal} ${APELIDOS[c.animal] ?? ''} ${c.corte} ${APELIDOS[c.corte] ?? ''}`)

/** Cortes em que toda palavra da busca bate (inteira; comeco de palavra so com 5 letras ou mais). */
export function cortesDaBusca(busca: string, lista: Corte[] = cortes): Corte[] {
  const palavras = palavrasDe(busca)
  if (palavras.length === 0) return []
  return lista.filter((c) => {
    const tem = vocabulario(c)
    return palavras.every((p) => tem.some((t) => t === p || (p.length >= 5 && t.startsWith(p))))
  })
}

/**
 * O nome do produto embalado casa com a palavra buscada? Numa busca de carne a palavra tem de vir inteira,
 * senao "alcatra" acha "Conhaque de Alcatrao" e "asa" acha "casa".
 */
export function casaNoNome(texto: string, palavra: string, buscaDeCarne: boolean) {
  if (!buscaDeCarne || !/^[a-z]+$/.test(palavra)) return texto.includes(palavra)
  return new RegExp(`\\b${palavra}(s|es)?\\b`).test(texto)
}

export const precoQueVale = (o: OfertaDeCarne, modo: ModoClube) => (modo === 'sem-clube' ? o.precoKg : (o.clubeKg ?? o.precoKg))

/** Ofertas de cada corte no modo de clube escolhido, da mais barata pra mais cara; corte sem oferta sai. */
export function cortesNoModo(lista: Corte[], modo: ModoClube): Corte[] {
  return lista
    .map((c) => ({
      ...c,
      ofertas: c.ofertas
        .filter((o) => modo !== 'so-clube' || o.clubeKg)
        .sort((a, b) => precoQueVale(a, modo) - precoQueVale(b, modo)),
    }))
    .filter((c) => c.ofertas.length > 0)
}
