import { linhasDoAlvo } from './alvo-da-lista'
import type { EstadoMavi, RespostaConversa, SaidaParser } from './contratos'
import { aplicarOperacao } from './ferramentas'
import { montarResposta, type ContextoConversa } from './resposta-conversa'
import { nomeNaFrase, textoDaLista } from './textos-conversa'
import {
  AVISO_REMOCAO_AMBIGUA,
  AVISO_REMOCAO_NAO_ENCONTRADA,
  textoDaRemocaoAmbigua,
  textoDoItemAusente,
  textoDoItemTirado,
} from './textos-remocao'

/** "tira o arroz e o pneu": cada termo tem o seu desfecho, e a resposta conta todos. */
export function responderRemocao(
  contexto: ContextoConversa,
  estado: EstadoMavi,
  { alvoTermo, termosNegados }: SaidaParser,
): RespostaConversa {
  const { base } = contexto
  const termos = termosNegados?.length ? termosNegados : [alvoTermo || 'esse item']
  const tirados: string[] = []
  const ausentes: string[] = []
  const ambiguos: string[] = []
  let atual = estado
  for (const termo of termos) {
    const [alvo, ...outros] = linhasDoAlvo(atual, termo)
    if (!alvo) {
      ausentes.push(termo)
    } else if (outros.length > 0) {
      const candidatos = [alvo, ...outros].map((linha) => nomeNaFrase(base, linha))
      ambiguos.push(textoDaRemocaoAmbigua(termo, candidatos))
    } else {
      tirados.push(nomeNaFrase(base, alvo))
      atual = aplicarOperacao(base, atual, { tipo: 'remover', linhaId: alvo.pedido.linhaId })
    }
  }

  const textos = [...ambiguos]
  const avisos: string[] = []
  if (ausentes.length > 0) {
    textos.unshift(textoDoItemAusente(ausentes, estado.linhas.length === 0))
    avisos.push(AVISO_REMOCAO_NAO_ENCONTRADA)
  }
  if (ambiguos.length > 0) avisos.push(AVISO_REMOCAO_AMBIGUA)
  if (tirados.length > 0) {
    const tirei = textoDoItemTirado(tirados)
    textos.unshift(atual.linhas.length === 0 ? `${tirei} Sua lista ficou vazia.` : textoDaLista(atual, tirei))
  }
  return montarResposta(contexto, atual, textos.join(' '), {
    avisos,
    expressao: ambiguos.length > 0 ? 'qual-voce-quer' : undefined,
  })
}
