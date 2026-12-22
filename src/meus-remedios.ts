'use client'

import { criarListaGuardada, objetosUnicos } from './guardado'
import { eanValido } from './remedios'

export interface MeuRemedio {
  ean: string
  nome: string
  /** caixas por mês */
  caixas: number
}

export const MAXIMO_REMEDIOS = 30

export function validarMeusRemedios(dados: unknown): MeuRemedio[] {
  return objetosUnicos(dados, 'ean')
    .flatMap((i) => {
      const caixas = Math.floor(Number(i.caixas))
      return eanValido(i.ean as string) && typeof i.nome === 'string' && caixas >= 1
        ? [{ ean: i.ean as string, nome: i.nome.slice(0, 200), caixas: Math.min(caixas, 20) }]
        : []
    })
    .slice(0, MAXIMO_REMEDIOS)
}

const lista = criarListaGuardada<MeuRemedio>('medivel-meus-remedios', validarMeusRemedios)
export const useMeusRemedios = lista.useLista

export function guardarRemedio(remedio: MeuRemedio) {
  lista.mudar((l) =>
    l.some((i) => i.ean === remedio.ean) ? l.map((i) => (i.ean === remedio.ean ? remedio : i)) : [...l, remedio],
  )
}

export const tirarRemedio = (ean: string) => lista.mudar((l) => l.filter((i) => i.ean !== ean))
export const apagarRemedios = () => lista.mudar(() => [])
