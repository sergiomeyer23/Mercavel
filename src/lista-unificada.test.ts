import { describe, expect, it } from 'vitest'
import {
  abaInicialDaLista,
  HREF_BOTAO_LISTA_TOPO,
  HREF_COMPARAR_LISTA,
  parametroListaCompartilhada,
  rotuloAbaComparar,
  rotuloBotaoListaTopo,
  urlCompararItem,
  urlListaDeCesta,
} from './lista-unificada'

describe('urlCompararItem', () => {
  it('monta /busca?q=... com o nome do item codificado', () => {
    expect(urlCompararItem('Arroz 5kg')).toBe('/busca?q=Arroz%205kg')
    expect(urlCompararItem('  Café 500g & Açúcar  ')).toBe('/busca?q=Caf%C3%A9%20500g%20%26%20A%C3%A7%C3%BAcar')
  })

  it('retorna vazio quando o nome está em branco', () => {
    expect(urlCompararItem('')).toBe('')
    expect(urlCompararItem('   ')).toBe('')
  })
})

describe('urlListaDeCesta (compatibilidade /cesta -> /lista)', () => {
  it('redireciona /cesta puro para /lista?aba=comparar', () => {
    expect(urlListaDeCesta()).toBe('/lista?aba=comparar')
    expect(urlListaDeCesta({})).toBe('/lista?aba=comparar')
  })

  it('preserva query string ?c=... de link compartilhado histórico', () => {
    const url = urlListaDeCesta({ c: 'arroz-5kg:2,feijao-1kg:1' })
    const parsed = new URL(url, 'https://mercavel.vercel.app')
    expect(parsed.pathname).toBe('/lista')
    expect(parsed.searchParams.get('aba')).toBe('comparar')
    expect(parsed.searchParams.get('c')).toBe('arroz-5kg:2,feijao-1kg:1')
  })

  it('preserva query string ?i=... e demais parâmetros (ex.: UTM)', () => {
    const url = urlListaDeCesta('?i=leite:3&utm_source=whatsapp')
    const parsed = new URL(url, 'https://mercavel.vercel.app')
    expect(parsed.pathname).toBe('/lista')
    expect(parsed.searchParams.get('aba')).toBe('comparar')
    expect(parsed.searchParams.get('i')).toBe('leite:3')
    expect(parsed.searchParams.get('utm_source')).toBe('whatsapp')
  })

  it('aceita URLSearchParams e múltiplos valores sem perder dados', () => {
    const url = urlListaDeCesta({ i: ['a:1', 'b:2'], modo: 'comparar' })
    const parsed = new URL(url, 'https://mercavel.vercel.app')
    expect(parsed.searchParams.getAll('i')).toEqual(['a:1', 'b:2'])
    expect(parsed.searchParams.get('aba')).toBe('comparar')
    expect(parsed.searchParams.has('modo')).toBe(false)
  })
})

describe('abaInicialDaLista e parametroListaCompartilhada', () => {
  it('abre em "mercado" por padrão sem baixar base', () => {
    expect(abaInicialDaLista(new URLSearchParams())).toBe('mercado')
  })

  it('abre em "comparar" com ?aba=comparar, ?modo=comparar, ?c=... ou ?i=...', () => {
    expect(abaInicialDaLista(new URLSearchParams('aba=comparar'))).toBe('comparar')
    expect(abaInicialDaLista(new URLSearchParams('modo=comparar'))).toBe('comparar')
    expect(abaInicialDaLista(new URLSearchParams('c=arroz:1'))).toBe('comparar')
    expect(abaInicialDaLista(new URLSearchParams('i=arroz:1'))).toBe('comparar')
  })

  it('extrai lista compartilhada de ?c= ou ?i=', () => {
    expect(parametroListaCompartilhada(new URLSearchParams('c=a:2,b:1'))).toBe('a:2,b:1')
    expect(parametroListaCompartilhada(new URLSearchParams('i=a:2'))).toBe('a:2')
    expect(parametroListaCompartilhada(new URLSearchParams('aba=comparar'))).toBeNull()
  })
})

describe('rótulos com contador de itens do catálogo', () => {
  it('mostra contagem apenas quando há itens', () => {
    expect(rotuloBotaoListaTopo(0)).toBe('Lista')
    expect(rotuloBotaoListaTopo(3)).toBe('Lista · 3')
    expect(rotuloAbaComparar(0)).toBe('Comparar nos mercados')
    expect(rotuloAbaComparar(3)).toBe('Comparar nos mercados (3)')
  })

  // Contrato mudado pelo Sérgio em 01/01/2027: o contador do topo é da lista, então leva a /lista.
  it('o botão do topo abre a lista do mercado e a comparação tem endereço próprio', () => {
    expect(HREF_BOTAO_LISTA_TOPO).toBe('/lista')
    expect(HREF_COMPARAR_LISTA).toBe('/lista?aba=comparar')
  })
})
