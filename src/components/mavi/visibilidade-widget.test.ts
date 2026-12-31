import { describe, expect, it } from 'vitest'
import { widgetMaviVisivel } from './visibilidade-widget'

describe('widgetMaviVisivel', () => {
  it.each(['/', '/lista', '/mavi-promocoes', null])('mostra o widget em %s', (rota) => {
    expect(widgetMaviVisivel(rota)).toBe(true)
  })

  it.each(['/mavi', '/mavi/qualquer-coisa'])(
    'esconde o widget em %s, que já tem o painel na página',
    (rota) => {
      expect(widgetMaviVisivel(rota)).toBe(false)
    },
  )
})
