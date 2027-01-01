import { describe, expect, it } from 'vitest'
import { ehCpfValido, filtrarRegistroParaGravacao } from './filtro-registro'
import type { RegistroConversa } from './registro-conversa'

function registroCom(mensagem: string, extras: Partial<RegistroConversa> = {}): RegistroConversa {
  return {
    sessao_id: '3f2b8c1e-7a4d-4e5f-9b6a-1c2d3e4f5a6b',
    mensagem,
    intencao: 'pedido_produto',
    interpretacao: {
      origem: 'regras',
      acao: 'montar_lista',
      subtipo: null,
      itens: [],
      alvo_termo: null,
      nova_quantidade: null,
      nova_unidade: null,
      termos_negados: [],
      confianca: null,
    },
    desfecho: { entraram: [], alterados: [], removidos: [], barrados: [], avisos: [], resposta: 'Anotado.' },
    versao_motor: '0.2.0+regras-3',
    versao_base: 'fixture-v1',
    ...extras,
  }
}

describe('filtro do registro: dado pessoal é mascarado e a linha nasce filtrada', () => {
  it('CPF formatado válido', () => {
    const resultado = filtrarRegistroParaGravacao(registroCom('meu cpf é 529.982.247-25, põe arroz'))
    expect(resultado.acao).toBe('gravar')
    if (resultado.acao !== 'gravar') return
    expect(resultado.registro.mensagem).toBe('meu cpf é [cpf mascarado], põe arroz')
    expect(resultado.registro.desfecho.filtro?.motivos).toContain('pii_cpf')
    expect(JSON.stringify(resultado.registro)).not.toContain('529.982.247-25')
  })

  it('CPF corrido válido (sem pontuação)', () => {
    const resultado = filtrarRegistroParaGravacao(registroCom('cpf 52998224725'))
    if (resultado.acao !== 'gravar') throw new Error('esperava gravar')
    expect(resultado.registro.mensagem).toBe('cpf [cpf mascarado]')
  })

  it('CPF inválido não é mascarado como CPF', () => {
    expect(ehCpfValido('11111111111')).toBe(false)
    expect(ehCpfValido('52998224725')).toBe(true)
    const resultado = filtrarRegistroParaGravacao(registroCom('código 11111111111 do pedido'))
    if (resultado.acao !== 'gravar') throw new Error('esperava gravar')
    expect(resultado.registro.mensagem).toContain('11111111111')
    expect(resultado.registro.desfecho.filtro).toBeUndefined()
  })

  it('telefone formatado, com e sem +55', () => {
    for (const mensagem of ['me liga no (45) 99909-9340', 'whats +55 45 99909-9340 por favor']) {
      const resultado = filtrarRegistroParaGravacao(registroCom(mensagem))
      if (resultado.acao !== 'gravar') throw new Error('esperava gravar')
      expect(resultado.registro.mensagem).toContain('[telefone mascarado]')
      expect(resultado.registro.mensagem).not.toContain('99909')
      expect(resultado.motivos).toContain('pii_telefone')
    }
  })

  it('celular corrido com DDD', () => {
    const resultado = filtrarRegistroParaGravacao(registroCom('meu número é 45999099340'))
    if (resultado.acao !== 'gravar') throw new Error('esperava gravar')
    expect(resultado.registro.mensagem).toBe('meu número é [telefone mascarado]')
  })

  it('e-mail', () => {
    const resultado = filtrarRegistroParaGravacao(registroCom('manda pra sergio.teste@exemplo.com.br'))
    if (resultado.acao !== 'gravar') throw new Error('esperava gravar')
    expect(resultado.registro.mensagem).toBe('manda pra [email mascarado]')
    expect(resultado.motivos).toContain('pii_email')
  })

  it('sequência longa de dígitos tipo cartão', () => {
    const resultado = filtrarRegistroParaGravacao(registroCom('cartão 4111 1111 1111 1111 final'))
    if (resultado.acao !== 'gravar') throw new Error('esperava gravar')
    expect(resultado.registro.mensagem).toBe('cartão [numero mascarado] final')
    expect(resultado.motivos).toContain('pii_sequenciaDigitos')
  })

  it('mascara também o eco do dado dentro do desfecho e da interpretação', () => {
    const registro = registroCom('arroz', {
      desfecho: {
        entraram: [],
        alterados: [],
        removidos: [],
        barrados: [],
        avisos: [],
        resposta: 'Anotei. Teu e-mail é sergio.teste@exemplo.com.br, né?',
      },
    })
    const resultado = filtrarRegistroParaGravacao(registro)
    if (resultado.acao !== 'gravar') throw new Error('esperava gravar')
    expect(resultado.registro.desfecho.resposta).toContain('[email mascarado]')
    expect(JSON.stringify(resultado.registro)).not.toContain('sergio.teste@exemplo.com.br')
  })

  it('mensagem comum passa intacta, sem marca de filtro', () => {
    const registro = registroCom('2 arroz 5kg, feijão carioca e leite')
    const resultado = filtrarRegistroParaGravacao(registro)
    expect(resultado).toEqual({ acao: 'gravar', registro, motivos: [] })
  })
})

describe('filtro do registro: lixo estrutural e spam são descartados sem gravar', () => {
  it('só pontuação', () => {
    expect(filtrarRegistroParaGravacao(registroCom('!!! ??? ...'))).toEqual({
      acao: 'descartar',
      motivos: ['lixo_sem_texto'],
    })
  })

  it('repetição extrema do mesmo caractere', () => {
    const resultado = filtrarRegistroParaGravacao(registroCom('aaaaaaaaaaaaaaaaaaaaaaaaaa'))
    expect(resultado.acao).toBe('descartar')
    if (resultado.acao === 'descartar') expect(resultado.motivos).toContain('repeticao_extrema')
  })

  it('repetição extrema da mesma palavra', () => {
    const resultado = filtrarRegistroParaGravacao(registroCom('compra compra compra compra compra compra'))
    expect(resultado.acao).toBe('descartar')
  })

  it('URLs em massa', () => {
    const resultado = filtrarRegistroParaGravacao(
      registroCom('promo http://a.com/x www.b.com/y https://c.com/z imperdível'),
    )
    expect(resultado.acao).toBe('descartar')
    if (resultado.acao === 'descartar') expect(resultado.motivos).toContain('spam_urls')
  })

  it('uma URL só não é spam', () => {
    const resultado = filtrarRegistroParaGravacao(registroCom('vi em http://exemplo.com uma oferta'))
    expect(resultado.acao).toBe('gravar')
  })
})
