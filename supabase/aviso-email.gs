// Google Apps Script: recebe o aviso do banco (aviso-email.sql) e manda e-mail para o dono do script.
// Publicar em script.google.com > Implantar > App da Web: executar como "Eu", acesso "Qualquer pessoa".
// O endereço gerado é segredo: vai para o Vault do Supabase, nunca para o repositório.
const LIMITE_POR_DIA = 50 // contra enxurrada: endereço vazado ou abuso do formulário

function doPost(e) {
  const trava = LockService.getScriptLock()
  trava.waitLock(10000)
  const props = PropertiesService.getScriptProperties()
  const hoje = new Date().toDateString()
  const n = props.getProperty('dia') === hoje ? Number(props.getProperty('n')) + 1 : 1
  props.setProperties({ dia: hoje, n: String(n) })
  trava.releaseLock()
  if (n > LIMITE_POR_DIA) return ContentService.createTextOutput('limite')

  const envio = JSON.parse(e.postData.contents)
  const linhas = [
    'Chegou um preço para revisar.',
    '',
    'Produto: ' + envio.produto,
    'Loja: ' + envio.mercado,
    'Preço: R$ ' + Number(envio.preco).toFixed(2).replace('.', ','),
    'Atenção: ' + ((envio.motivos || []).join('; ') || 'nada estranho na triagem'),
    'Foto: Storage > etiquetas > ' + envio.foto,
    '',
    'Para aprovar, troque o status para confirmado (ou rejeitado) na tabela envios:',
    'https://supabase.com/dashboard/project/mwmnunypetmfgoswocup/editor',
  ]
  if (n === LIMITE_POR_DIA) linhas.push('', 'Limite de avisos de hoje atingido: confira o painel, pode haver mais.')
  MailApp.sendEmail(Session.getEffectiveUser().getEmail(), 'Mercavel: preço para revisar', linhas.join('\n'))
  return ContentService.createTextOutput('ok')
}
