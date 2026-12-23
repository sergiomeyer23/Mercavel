import { useSyncExternalStore } from 'react'
import { MODELO_NO_AR, PREVIA_LIGADA, modeloDoEndereco, modeloNaData } from './tema'
import type { Modelo } from './tema'

const semAssinatura = () => () => {}

// A home é estática: o servidor desenha o modelo configurado e o navegador confere a data de verdade.
export function useModeloDeNatal(): Modelo | null {
  return useSyncExternalStore(
    semAssinatura,
    () => {
      const pedido = PREVIA_LIGADA ? modeloDoEndereco(window.location.search) : undefined
      return pedido === undefined ? modeloNaData(MODELO_NO_AR, new Date()) : pedido
    },
    () => MODELO_NO_AR,
  )
}
