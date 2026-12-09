'use client'

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

// Troca automática de fotos (carrossel). Regras:
// - a pausa é uma só pra página inteira: quem aperta "Pausar" em qualquer carrossel para todos;
// - sem escolha da pessoa, vale "reduzir movimento" do sistema (aí não troca sozinho);
// - não troca com a aba escondida; a pessoa sempre pode escolher a foto pelos pontos.

const INTERVALO = 6000
const REDUZIR_MOVIMENTO = '(prefers-reduced-motion: reduce)'

// null = a pessoa não escolheu: vale o sistema
let escolhaDaPessoa: boolean | null = null
const ouvintes = new Set<() => void>()

function assinar(avisar: () => void) {
  ouvintes.add(avisar)
  const consulta = window.matchMedia(REDUZIR_MOVIMENTO)
  consulta.addEventListener('change', avisar)
  return () => {
    ouvintes.delete(avisar)
    consulta.removeEventListener('change', avisar)
  }
}

const pausadoAgora = () => escolhaDaPessoa ?? window.matchMedia(REDUZIR_MOVIMENTO).matches

export function useCarrossel(total: number, inicio = 0) {
  const [indice, setIndice] = useState(total > 0 ? inicio % total : 0)
  // no servidor (e na hidratação) vale "não pausado": a primeira foto aparece e o resto vem depois de montar
  const pausado = useSyncExternalStore(assinar, pausadoAgora, () => false)
  const parado = pausado || total < 2

  useEffect(() => {
    if (parado) return
    const relogio = setInterval(() => {
      if (!document.hidden) setIndice((i) => (i + 1) % total)
    }, INTERVALO)
    return () => clearInterval(relogio)
  }, [parado, total])

  const alternarPausa = useCallback(() => {
    escolhaDaPessoa = !pausadoAgora()
    ouvintes.forEach((avisar) => avisar())
  }, [])

  return { indice, irPara: setIndice, pausado, alternarPausa }
}
