const ROTA_MAVI = '/mavi'

// A página da Mavi já traz o painel; o widget ali criaria um segundo chat.
export function widgetMaviVisivel(rota: string | null): boolean {
  if (rota === null) return true
  return rota !== ROTA_MAVI && !rota.startsWith(`${ROTA_MAVI}/`)
}
