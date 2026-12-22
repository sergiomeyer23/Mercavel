// "Meu remédio todo mês": agrupa os preços de farmácia por código de barras e faz as contas da lista da pessoa.
//
// Remédio é dado de saúde. A lista fica só no aparelho, e o servidor não fica sabendo o que tem nela: os
// preços são divididos em partes por código de barras, e o navegador baixa a parte inteira (cerca de
// 340 produtos) onde o remédio está, em vez de perguntar o preço daquele remédio.
import type { PrecoFarmacia } from './farmacia'

export const PARTES_DE_REMEDIO = 128

export interface PrecoNaRede {
  farmacia: string
  preco: number
  dataColeta: string
}

export interface Remedio {
  ean: string
  nome: string
  marca: string
  /** do mais barato pro mais caro, um por rede */
  precos: PrecoNaRede[]
}

/** Código de barras de verdade (12 a 14 dígitos, com o dígito verificador certo); código interno de loja não junta. */
export function eanValido(ean: string): boolean {
  if (!/^\d{12,14}$/.test(ean)) return false
  const digitos = [...ean].map(Number)
  const verificador = digitos.pop() as number
  const soma = digitos.reverse().reduce((total, d, i) => total + d * (i % 2 === 0 ? 3 : 1), 0)
  return (10 - (soma % 10)) % 10 === verificador
}

/** Em qual parte o código está. Só depende do código, então servidor e navegador chegam no mesmo número. */
export const parteDoEan = (ean: string) => Number(BigInt(ean) % BigInt(PARTES_DE_REMEDIO))

export function agruparPorEan(precos: PrecoFarmacia[]): Remedio[] {
  const porEan = new Map<string, Map<string, PrecoFarmacia>>()
  for (const p of precos) {
    if (!eanValido(p.ean)) continue
    const redes = porEan.get(p.ean) ?? new Map<string, PrecoFarmacia>()
    const outro = redes.get(p.farmacia)
    // a mesma rede com o mesmo código duas vezes: vale o mais recente e, no empate, o menor
    if (!outro || p.dataColeta > outro.dataColeta || (p.dataColeta === outro.dataColeta && p.preco < outro.preco)) {
      redes.set(p.farmacia, p)
    }
    porEan.set(p.ean, redes)
  }
  return [...porEan].map(([ean, redes]) => {
    const linhas = [...redes.values()].sort((a, b) => a.preco - b.preco || a.farmacia.localeCompare(b.farmacia, 'pt-BR'))
    return {
      ean,
      nome: linhas[0].nome,
      marca: linhas.find((l) => l.marca)?.marca ?? '',
      precos: linhas.map(({ farmacia, preco, dataColeta }) => ({ farmacia, preco, dataColeta })),
    }
  })
}

const simples = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Busca pra montar a lista: todas as palavras no nome ou na marca; quem está em mais redes vem primeiro. */
export function buscarRemedios(remedios: Remedio[], termo: string, quantos = 12): Remedio[] {
  const palavras = simples(termo.trim()).split(/\s+/).filter(Boolean)
  if (palavras.length === 0) return []
  return remedios
    .filter((r) => {
      const texto = simples(`${r.nome} ${r.marca}`)
      return palavras.every((p) => texto.includes(p))
    })
    .sort(
      (a, b) =>
        Number(simples(b.nome).startsWith(palavras[0])) - Number(simples(a.nome).startsWith(palavras[0])) ||
        b.precos.length - a.precos.length ||
        a.nome.localeCompare(b.nome, 'pt-BR'),
    )
    .slice(0, quantos)
}

export interface ItemDaLista {
  remedio: Remedio
  caixas: number
}

export interface ContaDoMes {
  /** cada remédio na rede mais barata */
  dividido: number
  redesNoDividido: number
  /** redes que têm todos os remédios da lista, da mais barata pra mais cara */
  tudoJunto: { farmacia: string; total: number }[]
}

const centavos = (valor: number) => Math.round(valor * 100) / 100

export function contaDoMes(itens: ItemDaLista[]): ContaDoMes | null {
  const comPreco = itens.filter((i) => i.remedio.precos.length > 0)
  if (comPreco.length === 0) return null
  const redes = new Map<string, { total: number; itens: number }>()
  for (const { remedio, caixas } of comPreco) {
    for (const p of remedio.precos) {
      const r = redes.get(p.farmacia) ?? { total: 0, itens: 0 }
      redes.set(p.farmacia, { total: r.total + p.preco * caixas, itens: r.itens + 1 })
    }
  }
  return {
    dividido: centavos(comPreco.reduce((soma, i) => soma + i.remedio.precos[0].preco * i.caixas, 0)),
    redesNoDividido: new Set(comPreco.map((i) => i.remedio.precos[0].farmacia)).size,
    tudoJunto: [...redes]
      .filter(([, r]) => r.itens === comPreco.length)
      .map(([farmacia, r]) => ({ farmacia, total: centavos(r.total) }))
      .sort((a, b) => a.total - b.total),
  }
}

/** Lembrete mensal pra agenda do celular (.ics). O texto não diz nome de remédio: agenda costuma ser compartilhada. */
export function lembreteMensal(dia: number, url: string, agora = new Date()): string {
  const d = Math.min(28, Math.max(1, Math.floor(dia)))
  const inicio = new Date(agora.getFullYear(), agora.getMonth() + (d <= agora.getDate() ? 1 : 0), d)
  const data = `${inicio.getFullYear()}${String(inicio.getMonth() + 1).padStart(2, '0')}${String(d).padStart(2, '0')}`
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mercavel//Compra do mes//PT-BR',
    'BEGIN:VEVENT',
    `UID:compra-do-mes-${data}@mercavel.com.br`,
    `DTSTAMP:${agora.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART;TZID=America/Sao_Paulo:${data}T090000`,
    'DURATION:PT15M',
    `RRULE:FREQ=MONTHLY;BYMONTHDAY=${d}`,
    'SUMMARY:Conferir os preços da compra do mês',
    `DESCRIPTION:${url}`,
    `URL:${url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Conferir os preços da compra do mês',
    'TRIGGER:PT0M',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
