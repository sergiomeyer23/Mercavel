// canal público de contato e de aviso de erro: e-mail com assunto e roteiro já preenchidos
export const EMAIL_CONTATO = 'sergio.gabriel.meyer10@gmail.com'

export const LINK_AVISAR_ERRO =
  `mailto:${EMAIL_CONTATO}?subject=` +
  encodeURIComponent('Mercavel: aviso de erro') +
  '&body=' +
  encodeURIComponent('Página (link):\n\nO que está errado:\n\nO que deveria aparecer:\n')

/** E-mail de aviso de erro já preenchido com o item que a pessoa estava vendo (produto, combustível ou remédio). */
export function linkAvisarErroDoItem(a: { item: string; url: string; precoMostrado: string }): string {
  return (
    `mailto:${EMAIL_CONTATO}?subject=` +
    encodeURIComponent(`Mercavel: erro de preço, ${a.item}`.slice(0, 120)) +
    '&body=' +
    encodeURIComponent(
      `Item: ${a.item}\nPágina: ${a.url}\nPreço que o Mercavel mostra: ${a.precoMostrado}\n\n` +
        'Preço que vi na loja:\nNome da loja, posto ou farmácia:\nData:\n',
    )
  )
}
