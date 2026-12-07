// canal público de contato e de aviso de erro: e-mail com assunto e roteiro já preenchidos
export const EMAIL_CONTATO = 'sergio.gabriel.meyer10@gmail.com'

export const LINK_AVISAR_ERRO =
  `mailto:${EMAIL_CONTATO}?subject=` +
  encodeURIComponent('Mercavel: aviso de erro') +
  '&body=' +
  encodeURIComponent('Página (link):\n\nO que está errado:\n\nO que deveria aparecer:\n')
