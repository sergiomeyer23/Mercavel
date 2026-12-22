import { describe, expect, it, vi, type Mock } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import { acharChave, chaveValida, cnpjValido, digitoDaChave, lerNota } from './nfce'
import { enviarPreco, pareceEnvio } from './repositorio'
import { criarRepositorioServidor, precosConfirmadosDoProduto } from './repositorio-servidor'
import { clienteSupabase } from './supabase'
import { avaliarEnvio, REGRAS } from './regras'
import type { NovoEnvio } from './tipos'

// o módulo do Supabase é mockado: os testes nunca tocam na rede nem no projeto de verdade
vi.mock('./supabase', () => ({
  clienteSupabase: vi.fn(() => null),
  idDoUsuarioAnonimo: vi.fn(async () => 'usuario-anonimo-1'),
}))

const agora = new Date('2026-10-29T12:00:00Z')
const novo = (extra: Partial<NovoEnvio> = {}): NovoEnvio => ({
  usuarioId: 'u1',
  produtoId: 'p1',
  mercadoId: 'muffato',
  preco: 10,
  criadoEm: agora.toISOString(),
  foto: 'data:image/jpeg;base64,xx',
  captura: { feitaEm: '2026-10-29T11:55:00Z', lat: -24.95, lng: -53.46, origem: 'camera_app' },
  nota: null,
  ...extra,
})
const ctx = { precoDeReferencia: 10, enviosDoUsuarioHoje: 0 }

describe('avaliarEnvio', () => {
  it('manda até o envio bom para revisão, sem motivo de atenção', () => {
    expect(avaliarEnvio(novo(), ctx)).toEqual({ status: 'revisao_manual', motivos: [] })
  })
  it('rejeita preço inválido, sem foto e acima do limite diário', () => {
    expect(avaliarEnvio(novo({ preco: 0 }), ctx).status).toBe('rejeitado')
    expect(avaliarEnvio(novo({ foto: null }), ctx).status).toBe('rejeitado')
    expect(avaliarEnvio(novo(), { ...ctx, enviosDoUsuarioHoje: REGRAS.limiteDiario }).status).toBe('rejeitado')
  })
  it('manda para revisão manual o que é estranho', () => {
    const arquivo = avaliarEnvio(novo({ captura: { ...novo().captura, origem: 'arquivo' } }), ctx)
    expect(arquivo.status).toBe('revisao_manual')
    const antiga = avaliarEnvio(novo({ captura: { ...novo().captura, feitaEm: '2026-10-29T10:00:00Z' } }), ctx)
    expect(antiga.motivos).toContain('foto tirada há mais de 15 minutos')
    const longe = avaliarEnvio(novo({ captura: { ...novo().captura, lat: -23.5, lng: -46.6 } }), ctx)
    expect(longe.motivos).toContain('localização fora de Cascavel')
    const semGps = avaliarEnvio(novo({ captura: { ...novo().captura, lat: null, lng: null } }), ctx)
    expect(semGps.motivos).toContain('sem localização')
    expect(avaliarEnvio(novo({ preco: 40 }), ctx).status).toBe('revisao_manual')
    expect(avaliarEnvio(novo({ preco: 3 }), ctx).status).toBe('revisao_manual')
  })
  it('aceita preço quando a base ainda não tem referência', () => {
    expect(avaliarEnvio(novo({ preco: 99 }), { ...ctx, precoDeReferencia: null }).status).toBe('revisao_manual')
  })
})

describe('nota fiscal', () => {
  const base43 = '4126101122233300018165001000123456110012345'
  const chave = base43 + digitoDaChave(base43)
  it('valida o dígito verificador da chave', () => {
    expect(base43).toHaveLength(43)
    expect(chaveValida(chave)).toBe(true)
    const errada = chave.slice(0, 20) + (chave[20] === '1' ? '2' : '1') + chave.slice(21)
    expect(chaveValida(errada)).toBe(false)
  })
  it('valida CNPJ', () => {
    expect(cnpjValido('11.222.333/0001-81')).toBe(true)
    expect(cnpjValido('11.222.333/0001-82')).toBe(false)
    expect(cnpjValido('00000000000000')).toBe(false)
  })
  it('acha a chave dentro do link do QR code e lê só o que importa', () => {
    const url = `https://www.fazenda.pr.gov.br/nfce/qrcode?p=${chave}|2|1|1|ABCDEF`
    expect(acharChave(url)).toBe(chave)
    const nota = lerNota(url)
    expect(nota).toMatchObject({ cnpj: '11222333000181', emissao: '2026-10', uf: '41', modelo: '65', chaveValida: true })
    expect(Object.keys(nota ?? {})).not.toContain('cpf')
  })
  it('avisa quando a nota é de outro estado ou a chave não bate', () => {
    const sp = '3526' + base43.slice(4)
    const nota = lerNota(sp + digitoDaChave(sp))
    expect(nota?.avisos).toContain('nota de outro estado')
    expect(lerNota('1'.repeat(44))?.chaveValida).toBe(false)
    expect(lerNota('sem chave nenhuma')).toBeNull()
  })
})

describe('validação de entradas', () => {
  it('rejeita preço absurdo, foto que não é imagem embutida e ids com caracteres estranhos', () => {
    expect(avaliarEnvio(novo({ preco: 1e9 }), ctx).status).toBe('rejeitado')
    expect(avaliarEnvio(novo({ foto: 'javascript:alert(1)' }), ctx).motivos).toEqual(['foto inválida'])
    expect(avaliarEnvio(novo({ foto: 'https://x.com/a.jpg' }), ctx).status).toBe('rejeitado')
    expect(avaliarEnvio(novo({ produtoId: '<img onerror=x>' }), ctx).status).toBe('rejeitado')
    expect(avaliarEnvio(novo({ mercadoId: "a'; drop table" }), ctx).status).toBe('rejeitado')
  })
  it('aceita foto jpeg embutida', () => {
    expect(avaliarEnvio(novo({ foto: 'data:image/jpeg;base64,/9j/4AAQ' }), ctx).status).toBe('revisao_manual')
  })
  it('pareceEnvio descarta o que foi mexido à mão no localStorage', () => {
    const bom = { id: 'a', usuarioId: 'u', produtoId: 'p', mercadoId: 'm', preco: 3, criadoEm: agora.toISOString(), captura: {}, status: 'revisao_manual', motivos: [], pontos: 0 }
    expect(pareceEnvio(bom)).toBe(true)
    expect(pareceEnvio({ ...bom, status: 'hackeado' })).toBe(false)
    expect(pareceEnvio({ ...bom, preco: '3' })).toBe(false)
    expect(pareceEnvio(null)).toBe(false)
  })
})

describe('repositorioServidor', () => {
  it('sobe a foto na pasta do usuário e grava o envio com o status da triagem', async () => {
    const mock = clienteMock()
    const repo = criarRepositorioServidor(mock.cliente)
    const resultado = await repo.salvar(novo(), ctx)
    expect(resultado).toMatchObject({ id: 'envio-1', status: 'revisao_manual', foto: null, pontos: 0 })
    expect(mock.storageFrom).toHaveBeenCalledWith('etiquetas')
    expect(mock.upload).toHaveBeenCalledTimes(1)
    const [caminho, blob] = mock.upload.mock.calls[0]
    expect(caminho).toMatch(/^usuario-anonimo-1\/[0-9a-f-]+\.jpg$/)
    expect(blob.type).toBe('image/jpeg')
    const linha = mock.insert.mock.calls[0][0]
    expect(linha).toMatchObject({
      usuario_id: 'usuario-anonimo-1',
      produto_id: 'p1',
      mercado_id: 'muffato',
      preco: 10,
      status: 'revisao_manual',
      em_cascavel: true,
    })
    expect(linha.foto_path).toBe(caminho)
    // privacidade: a coordenada exata nunca sai do celular, só o booleano
    expect(Object.keys(linha)).not.toContain('lat')
    expect(Object.keys(linha)).not.toContain('lng')
    expect(Object.keys(linha)).not.toContain('latitude')
    expect(Object.keys(linha)).not.toContain('longitude')
  })

  it('não envia nada quando a triagem rejeita', async () => {
    const mock = clienteMock()
    const repo = criarRepositorioServidor(mock.cliente)
    const resultado = await repo.salvar(novo({ preco: 0 }), ctx)
    expect(resultado.status).toBe('rejeitado')
    expect(mock.upload).not.toHaveBeenCalled()
    expect(mock.insert).not.toHaveBeenCalled()
  })

  it('apaga a foto órfã quando o insert falha', async () => {
    const mock = clienteMock({ message: 'violação de regra' })
    const repo = criarRepositorioServidor(mock.cliente)
    await expect(repo.salvar(novo(), ctx)).rejects.toThrow('Não consegui enviar')
    expect(mock.remove).toHaveBeenCalledTimes(1)
    expect(mock.remove.mock.calls[0][0]).toEqual([mock.upload.mock.calls[0][0]])
  })

  it('listar devolve os envios com a foto por URL assinada', async () => {
    const mock = clienteMock()
    const repo = criarRepositorioServidor(mock.cliente)
    const lista = await repo.listar()
    expect(lista).toHaveLength(1)
    expect(lista[0]).toMatchObject({ id: 'envio-1', foto: 'https://x/foto.jpg' })
    expect(mock.createSignedUrl).toHaveBeenCalledWith('usuario-anonimo-1/foto.jpg', 3600)
  })

  it('enviarPreco grava no servidor pelo repositório', async () => {
    const mock = clienteMock()
    const repo = criarRepositorioServidor(mock.cliente)
    const resultado = await enviarPreco(novo(), repo, ctx)
    expect(resultado.id).toBe('envio-1')
    expect(mock.insert).toHaveBeenCalledTimes(1)
  })
})

describe('precosConfirmadosDoProduto', () => {
  it('lê os preços confirmados da view', async () => {
    const mock = clienteMock()
    vi.mocked(clienteSupabase).mockReturnValueOnce(mock.cliente)
    const precos = await precosConfirmadosDoProduto('p1')
    expect(precos).toEqual([{ mercadoId: 'muffato', preco: 9.5, criadoEm: agora.toISOString() }])
    expect(mock.from).toHaveBeenCalledWith('precos_confirmados')
  })

  it('devolve vazio sem backend', async () => {
    vi.mocked(clienteSupabase).mockReturnValueOnce(null)
    await expect(precosConfirmadosDoProduto('p1')).resolves.toEqual([])
  })
})

// uma linha da tabela `envios`, como o Supabase devolve
const linhaDoServidor = {
  id: 'envio-1',
  usuario_id: 'usuario-anonimo-1',
  produto_id: 'p1',
  mercado_id: 'muffato',
  preco: 10,
  preco_referencia: 10,
  criado_em: agora.toISOString(),
  foto_path: 'usuario-anonimo-1/foto.jpg',
  captura_em: '2026-10-29T11:55:00Z',
  em_cascavel: true,
  captura_origem: 'camera_app',
  nota_cnpj: null,
  nota_emissao: null,
  nota_valida: null,
  status: 'revisao_manual',
  motivos: [],
  pontos: 0,
}

// cliente Supabase de mentira: registra as chamadas sem tocar na rede
function clienteMock(erroInsert: { message: string } | null = null) {
  const upload: Mock<(caminho: string, blob: Blob) => Promise<{ data: { path: string }; error: null }>> = vi.fn(async () => ({
    data: { path: 'x' },
    error: null,
  }))
  const remove: Mock<(caminhos: string[]) => Promise<{ data: null; error: null }>> = vi.fn(async () => ({ data: null, error: null }))
  const createSignedUrl = vi.fn(async () => ({ data: { signedUrl: 'https://x/foto.jpg' }, error: null }))
  const storageFrom = vi.fn(() => ({ upload, remove, createSignedUrl }))
  const single = vi.fn(async () => ({ data: erroInsert ? null : linhaDoServidor, error: erroInsert }))
  const insert: Mock<(linha: Record<string, unknown>) => { select: () => { single: typeof single } }> = vi.fn(() => ({
    select: () => ({ single }),
  }))
  const order = vi.fn(async () => ({ data: [linhaDoServidor], error: null }))
  const viewOrder = vi.fn(async () => ({ data: [{ mercado_id: 'muffato', preco: 9.5, criado_em: agora.toISOString() }], error: null }))
  const select = vi.fn(() => ({ order, eq: () => ({ order: viewOrder }) }))
  const from = vi.fn(() => ({ insert, select }))
  const cliente = { storage: { from: storageFrom }, from } as unknown as SupabaseClient
  return { cliente, storageFrom, from, upload, remove, createSignedUrl, insert, single, select, order, viewOrder }
}
