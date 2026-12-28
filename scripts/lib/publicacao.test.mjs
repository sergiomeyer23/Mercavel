import { mkdtemp, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { gravarAtomico, hashDoConteudo, problemasDoManifesto, publicarArquivos, quedaSuspeita } from './publicacao.mjs'

describe('publicacao da base derivada', () => {
  it('gravarAtomico grava o conteudo e nao deixa temporario', async () => {
    const pasta = await mkdtemp(join(tmpdir(), 'mercavel-publicacao-'))
    const caminho = join(pasta, 'base.json')
    await gravarAtomico(caminho, '{"ok":true}\n')
    expect(await readFile(caminho, 'utf8')).toBe('{"ok":true}\n')
    expect(await readdir(pasta)).toEqual(['base.json'])
  })

  it('manifesto bate com o que foi publicado e denuncia divergencia', async () => {
    const gravados = {}
    const manifesto = await publicarArquivos(
      { 'src/data/products.json': '[]\n', 'src/data/prices.json': '[]\n' },
      async (caminho, conteudo) => {
        gravados[caminho] = conteudo
      },
    )
    expect(manifesto.arquivos['src/data/products.json']).toBe(hashDoConteudo('[]\n'))
    expect(problemasDoManifesto(manifesto, gravados)).toEqual([])
    expect(problemasDoManifesto(manifesto, { ...gravados, 'src/data/prices.json': '[1]\n' })).toHaveLength(1)
    expect(problemasDoManifesto(manifesto, { 'src/data/products.json': '[]\n' })).toHaveLength(1)
    expect(problemasDoManifesto(null, gravados)).toHaveLength(1)
  })

  it('o workflow commita o manifesto e tudo que ele cobre', async () => {
    const texto = (caminho) => readFile(new URL(caminho, import.meta.url), 'utf8')
    const [montar, workflow] = await Promise.all([texto('../montar-base.mjs'), texto('../../.github/workflows/coletar-precos.yml')])
    const bloco = montar.split('await publicarArquivos(')[1].split('(caminho, conteudo) =>')[0]
    const publicados = [...bloco.matchAll(/'((?:src|dados|public)\/[^']+)':/g)].map((m) => m[1])
    expect(publicados.length).toBeGreaterThan(0)
    // só o job montar: o de farmácia e combustível tem o próprio git add
    const jobMontar = workflow.split(/^ {2}montar:$/m)[1].split(/^ {2}[\w-]+:$/m)[0]
    const commitados = jobMontar.match(/^\s*git add (.+)$/m)[1].trim().split(/\s+/)
    const fora = [...publicados, 'dados/manifesto-base.json'].filter((a) => !commitados.some((c) => a === c || a.startsWith(`${c}/`)))
    expect(fora).toEqual([])
  })

  it('publicar de novo o mesmo conteudo gera o mesmo manifesto (idempotente)', async () => {
    const arquivos = { 'a.json': '1\n', 'b.json': '2\n' }
    const gravar = async () => {}
    const primeiro = await publicarArquivos(arquivos, gravar)
    const segundo = await publicarArquivos(arquivos, gravar)
    expect(segundo.arquivos).toEqual(primeiro.arquivos)
  })
})

describe('quedaSuspeita', () => {
  it('barra coleta que perdeu mais de 20% e aceita o resto', () => {
    expect(quedaSuspeita(1000, 0)).toBe(true)
    expect(quedaSuspeita(1000, 799)).toBe(true)
    expect(quedaSuspeita(1000, 800)).toBe(false)
    expect(quedaSuspeita(0, 10)).toBe(false)
  })
})
