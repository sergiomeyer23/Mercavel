import { normalizarTexto, type BaseMavi } from '../base'
import type { EstadoMavi } from '../contratos'
import { linhaCard } from '../ferramentas'
import type { CasoEval, ExpectativaTurno } from './casos'

// Avaliador dos turnos da suíte conversacional, compartilhado entre a suíte
// determinística (que asserta) e o harness ao vivo (que mede e agrega).
// Não asserta nada: devolve a lista de falhas, cada uma com o aspecto que
// quebrou (intenção, ferramenta/ação, entidade/lista ou texto) e a regra.

export type AspectoFalha = 'intencao' | 'ferramenta' | 'entidade' | 'texto'

export interface FalhaTurno {
  aspecto: AspectoFalha
  regra: string
  detalhe: string
}

export interface ContextoTurnoAvaliado {
  estado: EstadoMavi
  texto: string
  intencao: string | null
  acao: string | null
}

export function rotuloDaLinha(base: BaseMavi, estado: EstadoMavi, indice: number): string {
  const linha = estado.linhas[indice]
  const canonico = linha.estado.tipo === 'sem_preco' ? linha.estado.nome : ''
  // O item é o que ele resolveu ser ("arros" → Arroz), não o texto digitado:
  // o rótulo do card traz o nome real do produto casado.
  const resolvido = linhaCard(base, linha).rotulo
  return normalizarTexto(`${linha.pedido.termo} ${canonico} ${resolvido}`)
}

export function indiceDoTermo(base: BaseMavi, estado: EstadoMavi, termo: string): number {
  const alvo = normalizarTexto(termo)
  return estado.linhas.findIndex((_, i) => rotuloDaLinha(base, estado, i).includes(alvo))
}

export function avaliarTurno(
  base: BaseMavi,
  caso: CasoEval,
  turno: number,
  espera: ExpectativaTurno,
  contexto: ContextoTurnoAvaliado,
): FalhaTurno[] {
  const falhas: FalhaTurno[] = []
  const onde = `${caso.id} turno ${turno + 1}`
  const { estado, texto } = contexto
  const textoNorm = normalizarTexto(texto)
  const falha = (aspecto: AspectoFalha, regra: string, detalhe: string): void => {
    falhas.push({ aspecto, regra, detalhe: `${onde}: ${detalhe}` })
  }

  if (espera.intencao) {
    const aceitas: string[] = Array.isArray(espera.intencao) ? espera.intencao : [espera.intencao]
    if (contexto.intencao === null || !aceitas.includes(contexto.intencao)) {
      falha('intencao', 'intencao', `intenção ${contexto.intencao}, esperava ${aceitas.join(' | ')}`)
    }
  }
  if (espera.acao) {
    const aceitas: string[] = Array.isArray(espera.acao) ? espera.acao : [espera.acao]
    if (contexto.acao === null || !aceitas.includes(contexto.acao)) {
      falha('ferramenta', 'acao', `ação ${contexto.acao}, esperava ${aceitas.join(' | ')}`)
    }
  }
  for (const termo of espera.listaContem ?? []) {
    if (indiceDoTermo(base, estado, termo) < 0) {
      falha('entidade', 'listaContem', `lista deveria conter "${termo}"`)
    }
  }
  for (const termo of espera.listaNaoContem ?? []) {
    if (indiceDoTermo(base, estado, termo) !== -1) {
      falha('entidade', 'listaNaoContem', `lista NÃO deveria conter "${termo}"`)
    }
  }
  if (espera.totalLinhas !== undefined && estado.linhas.length !== espera.totalLinhas) {
    falha(
      'entidade',
      'totalLinhas',
      `total de linhas ${estado.linhas.length}, esperava ${espera.totalLinhas}`,
    )
  }
  for (const [termo, quantidade] of Object.entries(espera.quantidadeDe ?? {})) {
    const indice = indiceDoTermo(base, estado, termo)
    if (indice < 0) {
      falha('entidade', 'quantidadeDe', `quantidade de "${termo}": item ausente da lista`)
    } else if (estado.linhas[indice].pedido.quantidadeCompra !== quantidade) {
      falha(
        'entidade',
        'quantidadeDe',
        `qtd de "${termo}" ${estado.linhas[indice].pedido.quantidadeCompra}, esperava ${quantidade}`,
      )
    }
  }
  for (const trecho of espera.textoContem ?? []) {
    if (!textoNorm.includes(normalizarTexto(trecho))) {
      falha('texto', 'textoContem', `texto deveria conter "${trecho}"`)
    }
  }
  if (espera.textoContemAlgum) {
    const algum = espera.textoContemAlgum.some((trecho) => textoNorm.includes(normalizarTexto(trecho)))
    if (!algum) {
      falha('texto', 'textoContemAlgum', `texto deveria conter um de ${espera.textoContemAlgum.join(' | ')}`)
    }
  }
  for (const trecho of espera.textoNaoContem ?? []) {
    if (textoNorm.includes(normalizarTexto(trecho))) {
      falha('texto', 'textoNaoContem', `texto NÃO deveria conter "${trecho}"`)
    }
  }
  return falhas
}
