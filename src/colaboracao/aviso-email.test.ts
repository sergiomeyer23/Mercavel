import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'

// roda o supabase/aviso-email.gs com os serviços do Google trocados por dublês
const codigo = readFileSync(join(process.cwd(), 'supabase/aviso-email.gs'), 'utf8')

describe('aviso-email.gs', () => {
  it('manda um e-mail por envio, só para o dono, e para no limite do dia', () => {
    const guardado: Record<string, string> = {}
    const sendEmail = vi.fn()
    const doPost = new Function(
      'LockService', 'PropertiesService', 'ContentService', 'MailApp', 'Session',
      `${codigo}; return doPost`,
    )(
      { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
      { getScriptProperties: () => ({ getProperty: (k: string) => guardado[k], setProperties: (v: object) => Object.assign(guardado, v) }) },
      { createTextOutput: (t: string) => t },
      { sendEmail },
      { getEffectiveUser: () => ({ getEmail: () => 'dono@exemplo.com' }) },
    )
    const pedido = { postData: { contents: JSON.stringify({ produto: 'arroz', mercado: 'muffato', preco: 10.5, motivos: [], foto: 'u/a.jpg' }) } }

    for (let i = 0; i < 52; i++) doPost(pedido)

    expect(sendEmail).toHaveBeenCalledTimes(50)
    const [para, , texto] = sendEmail.mock.calls[0]
    expect(para).toBe('dono@exemplo.com')
    expect(texto).toContain('Preço: R$ 10,50')
    expect(sendEmail.mock.calls[49][2]).toContain('Limite de avisos')
  })
})
