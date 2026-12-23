import { describe, expect, it } from 'vitest'
import { acharImagens } from './imagens'

describe('imagens do tema de Natal', () => {
  it('pasta vazia: nenhuma imagem, a tela usa o espaço provisório', () => {
    expect(acharImagens(() => false)).toEqual({})
  })

  it('acha o arquivo pelo nome fixo, em qualquer formato aceito', () => {
    const pasta = ['natal/1-cascavel/fundo-computador.jpg', 'natal/3-presente/medivel.png']
    expect(acharImagens((c) => pasta.includes(c))).toEqual({
      '1-cascavel/fundo-computador': '/natal/1-cascavel/fundo-computador.jpg',
      '3-presente/medivel': '/natal/3-presente/medivel.png',
    })
  })

  it('com dois formatos do mesmo nome, fica com o mais leve', () => {
    const pasta = ['natal/2-ceia/mesa-celular.png', 'natal/2-ceia/mesa-celular.webp']
    expect(acharImagens((c) => pasta.includes(c))).toEqual({
      '2-ceia/mesa-celular': '/natal/2-ceia/mesa-celular.webp',
    })
  })
})
