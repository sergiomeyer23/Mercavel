import { mkdtemp, readFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { gravarAtomico, hashDoConteudo, problemasDoManifesto, publicarArquivos } from './publicacao.mjs'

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

  it('publicar de novo o mesmo conteudo gera o mesmo manifesto (idempotente)', async () => {
    const arquivos = { 'a.json': '1\n', 'b.json': '2\n' }
    const gravar = async () => {}
    const primeiro = await publicarArquivos(arquivos, gravar)
    const segundo = await publicarArquivos(arquivos, gravar)
    expect(segundo.arquivos).toEqual(primeiro.arquivos)
  })
})
