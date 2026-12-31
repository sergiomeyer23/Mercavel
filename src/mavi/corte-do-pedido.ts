import { normalizarTexto, tokensDe, type BaseMavi, type CorteBase } from './base'
import type { ItemPedido } from './contratos'
import { aplicarSinonimos } from './vocabulario'

const ANIMAIS_DE_CORTE: [RegExp, string][] = [
  [/\b(porco|suin[oa]s?)\b/, 'Porco'],
  [/\b(frango|galinha)\b/, 'Frango'],
  [/\b(boi|bovin[oa]s?|gado)\b/, 'Boi'],
]

export function corteDoPedido(base: BaseMavi, pedido: ItemPedido): CorteBase | null {
  const termo = aplicarSinonimos(pedido.termo)
  // "costela de porco" não pode cair na costela de boi só porque ela vem antes.
  const animal = ANIMAIS_DE_CORTE.find(([padrao]) => padrao.test(termo))?.[1]
  const cortes = base.cortes.filter((corte) => !animal || corte.animal === animal)
  const direto = cortes.find((corte) => {
    const nome = normalizarTexto(`${corte.animal} ${corte.corte}`)
    const soCorte = normalizarTexto(corte.corte)
    return termo === soCorte || termo === nome || nome.includes(termo) || termo.includes(soCorte)
  })
  if (pedido.unidadeCompra !== 'kg' && pedido.unidadeCompra !== 'g') {
    // Sem peso, só o nome inequívoco do corte vira item por kg: "costela de
    // porco", "pernil", "picanha". Termo genérico ("frango", "carne") não é
    // corte e segue para o matching comum.
    if (!direto) return null
    const soCorte = normalizarTexto(direto.corte)
    const nome = normalizarTexto(`${direto.animal} ${direto.corte}`)
    // "carne moída" é nome de preparo genérico, não corte de balcão: sem peso
    // e sem animal nomeado, não vira item por kg.
    const inequivoco =
      termo === nome ||
      (animal !== undefined && termo.startsWith(`${soCorte} `)) ||
      (!termo.includes(' ') && termo === soCorte)
    return inequivoco ? direto : null
  }
  if (direto) return direto

  // "peito de frango" e "filé de frango": mesmas palavras em outra ordem.
  const palavras = tokensDe(termo).filter(
    (p) => p !== 'de' && p !== 'da' && p !== normalizarTexto(animal ?? ''),
  )
  if (!animal || palavras.length === 0) return null
  const comTodas = cortes.filter((corte) => {
    const doCorte = tokensDe(corte.corte)
    return palavras.every((palavra) => doCorte.includes(palavra))
  })
  return comTodas.find((corte) => tokensDe(corte.corte)[0] === palavras[0]) ?? comTodas[0] ?? null
}
