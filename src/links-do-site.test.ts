import { describe, expect, it } from 'vitest'
import { GRUPOS_DO_MENU, LINKS_DO_SITE } from './links-do-site'

const itens = GRUPOS_DO_MENU.flatMap((grupo) => grupo.itens)

describe('menu agrupado do celular', () => {
  it('mantém os quatro grupos na ordem da spec', () => {
    expect(GRUPOS_DO_MENU.map((g) => g.rotulo)).toEqual([
      'Comparar',
      'Descobrir',
      'Para empresas',
      'Mercavel',
    ])
  })

  it('nenhum destino do menu antigo some, e os novos são só as duas seções da home', () => {
    const antigos = LINKS_DO_SITE.map((l) => l.to)
    const novos = itens.map((i) => i.to)
    expect(novos).toEqual(expect.arrayContaining(antigos))
    expect(novos.filter((to) => !antigos.includes(to))).toEqual(['/#como-funciona', '/#origem-precos'])
  })

  it('descrições usam a contagem real, e sem ela mostram só a marca', () => {
    const descrever = (resumo: Parameters<NonNullable<(typeof itens)[number]['descricao']>>[0]) =>
      itens.slice(0, 3).map((i) => i.descricao?.(resumo))
    expect(descrever({ produtos: 5507, postos: 35, precosDeFarmacia: 73482 })).toEqual([
      '5.507 produtos em Cascavel',
      'Bombavel · 35 postos',
      'Medivel · 73.482 preços',
    ])
    expect(descrever(null)).toEqual([null, 'Bombavel', 'Medivel'])
  })
})
