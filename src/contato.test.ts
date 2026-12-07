import { describe, expect, it } from 'vitest'
import { EMAIL_CONTATO, LINK_AVISAR_ERRO, linkAvisarErroDoItem } from './contato'

describe('contato', () => {
  it('o aviso geral é um e-mail com assunto e roteiro', () => {
    expect(LINK_AVISAR_ERRO.startsWith(`mailto:${EMAIL_CONTATO}?subject=`)).toBe(true)
  })

  it('o aviso de um item leva o item, o link e o preço mostrado', () => {
    const link = linkAvisarErroDoItem({ item: 'Arroz 5kg', url: 'https://mercavel.vercel.app/produto/x', precoMostrado: 'Muffato R$ 30,90' })
    const [cabecalho, corpo] = decodeURIComponent(link).split('&body=')
    expect(cabecalho).toContain('subject=Mercavel: erro de preço, Arroz 5kg')
    expect(corpo).toContain('Página: https://mercavel.vercel.app/produto/x')
    expect(corpo).toContain('Preço que o Mercavel mostra: Muffato R$ 30,90')
    expect(corpo).toContain('Preço que vi na loja:')
  })
})
