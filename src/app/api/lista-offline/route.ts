export async function POST(request: Request) {
  if (request.headers.get('Origin') !== new URL(request.url).origin) {
    return new Response(null, { status: 403 })
  }
  // A única entrada permitida é a contagem, em até três bytes. Não registramos
  // corpo livre, cabeçalhos, URL de origem, identificação ou conteúdo da lista.
  const leitor = request.body?.getReader()
  if (!leitor) return new Response(null, { status: 400 })
  let texto = ''
  let bytes = 0
  const decoder = new TextDecoder()
  for (;;) {
    const { done, value } = await leitor.read()
    if (done) break
    bytes += value.length
    if (bytes > 3) {
      void leitor.cancel()
      return new Response(null, { status: 400 })
    }
    texto += decoder.decode(value)
  }
  if (!/^(?:[1-9]\d?|100)$/.test(texto)) return new Response(null, { status: 400 })
  console.info(JSON.stringify({ evento: 'lista_offline', aberturas: Number(texto) }))
  return new Response(null, { status: 204 })
}
