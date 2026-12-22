import type { NovoEnvio, StatusEnvio } from './tipos'

// tudo que dá pra ajustar fica aqui. os pontos são só reconhecimento por enquanto: não há tabela de troca
export const REGRAS = {
  limiteDiario: 30,
  janelaCapturaMinutos: 15,
  // faixa aceita em relação ao preço mediano que a base já tem pro produto
  faixaDePreco: { min: 0.4, max: 2.5 },
  // caixa aproximada de Cascavel/PR
  cascavel: { latMin: -25.15, latMax: -24.8, lngMin: -53.65, lngMax: -53.25 },
  // entradas fora disso nem chegam à triagem: não vêm do formulário do app
  limites: { precoMaximo: 10_000, fotoMaxChars: 2_000_000 },
  pontos: { base: 1, produtoDesatualizado: 2, primeiroDoMercado: 3, comNotaFiscal: 1 },
} as const

export interface ContextoDeAvaliacao {
  // preço mediano do produto na base (null se ainda não tem)
  precoDeReferencia: number | null
  enviosDoUsuarioHoje: number
}

export interface Avaliacao {
  status: Exclude<StatusEnvio, 'confirmado'>
  motivos: string[]
}

// só imagem embutida: nada de http:, javascript: ou svg
const FOTO_VALIDA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/
const ID_VALIDO = /^[a-z0-9][a-z0-9-]{0,99}$/i

const minutosEntre = (a: string, b: string) => Math.abs(new Date(a).getTime() - new Date(b).getTime()) / 60000

/**
 * Primeira triagem. Nada vale sozinho: tudo que não é rejeitado vai para o revisor.
 * rejeitado: não tem como valer. revisao_manual: uma pessoa olha; os motivos apontam o que é estranho.
 */
export function avaliarEnvio(envio: NovoEnvio, ctx: ContextoDeAvaliacao): Avaliacao {
  if (!Number.isFinite(envio.preco) || envio.preco <= 0 || envio.preco > REGRAS.limites.precoMaximo) {
    return { status: 'rejeitado', motivos: ['preço inválido'] }
  }
  if (!envio.foto) return { status: 'rejeitado', motivos: ['sem foto da etiqueta'] }
  if (!FOTO_VALIDA.test(envio.foto) || envio.foto.length > REGRAS.limites.fotoMaxChars) {
    return { status: 'rejeitado', motivos: ['foto inválida'] }
  }
  if (!ID_VALIDO.test(envio.produtoId) || !ID_VALIDO.test(envio.mercadoId)) {
    return { status: 'rejeitado', motivos: ['produto ou mercado inválido'] }
  }
  if (ctx.enviosDoUsuarioHoje >= REGRAS.limiteDiario) {
    return { status: 'rejeitado', motivos: [`limite de ${REGRAS.limiteDiario} envios por dia`] }
  }

  const motivos: string[] = []
  const { captura } = envio

  if (captura.origem !== 'camera_app') motivos.push('foto enviada de arquivo, não tirada no app')
  else if (minutosEntre(captura.feitaEm, envio.criadoEm) > REGRAS.janelaCapturaMinutos) {
    motivos.push('foto tirada há mais de 15 minutos')
  }

  if (captura.lat === null || captura.lng === null) motivos.push('sem localização')
  else {
    const c = REGRAS.cascavel
    if (captura.lat < c.latMin || captura.lat > c.latMax || captura.lng < c.lngMin || captura.lng > c.lngMax) {
      motivos.push('localização fora de Cascavel')
    }
  }

  if (ctx.precoDeReferencia) {
    const razao = envio.preco / ctx.precoDeReferencia
    if (razao < REGRAS.faixaDePreco.min || razao > REGRAS.faixaDePreco.max) {
      motivos.push('preço muito diferente do que a base tem pra esse produto')
    }
  }

  if (envio.nota && !envio.nota.chaveValida) motivos.push('chave da nota fiscal inválida')

  return { status: 'revisao_manual', motivos }
}
