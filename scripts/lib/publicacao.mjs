// Publicacao da base derivada (Kleppmann, cap. 10): a base do site e dado derivado
// do catalogo coletado. Publicar tem que ser atomico e verificavel:
// - cada arquivo grava num temporario e renomeia por cima (rename e atomico no
//   mesmo sistema de arquivos): queda no meio nao deixa arquivo pela metade;
// - o manifesto, com hash de cada arquivo publicado, grava POR ULTIMO e funciona
//   como marcador de commit: manifesto batendo com os arquivos = publicacao
//   completa; divergiu = publicacao interrompida ou arquivo mexido a mao.

import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

/**
 * Coleta que encolheu demais e' sintoma de bloqueio ou de site mudado, nao de catalogo menor.
 * shortcut: corte fixo de 20%; se uma loja encolher de verdade, gravar a base nova a mao.
 */
export const quedaSuspeita = (antes, depois) => depois < antes * 0.8

export const hashDoConteudo = (conteudo) => createHash('sha256').update(conteudo).digest('hex')

/** Grava conteudo em caminho de forma atomica (temporario + rename). */
export async function gravarAtomico(caminho, conteudo) {
  await mkdir(dirname(caminho), { recursive: true })
  const temporario = `${caminho}.tmp-${process.pid}`
  await writeFile(temporario, conteudo)
  await rename(temporario, caminho)
}

/**
 * Publica um conjunto de arquivos { caminhoRelativo: conteudo } e devolve o
 * manifesto { geradoEm, arquivos: { caminho: sha256 } }. Quem chama grava o
 * manifesto por ultimo, tambem com gravarAtomico.
 */
export async function publicarArquivos(arquivos, gravar) {
  const hashes = {}
  for (const [caminho, conteudo] of Object.entries(arquivos)) {
    await gravar(caminho, conteudo)
    hashes[caminho] = hashDoConteudo(conteudo)
  }
  return { geradoEm: new Date().toISOString(), arquivos: hashes }
}

/** Problemas entre manifesto e conteudos atuais. Lista vazia = publicacao integra. */
export function problemasDoManifesto(manifesto, conteudosAtuais) {
  if (!manifesto?.arquivos) return ['manifesto ausente ou ilegivel']
  const problemas = []
  for (const [caminho, hash] of Object.entries(manifesto.arquivos)) {
    const atual = conteudosAtuais[caminho]
    if (atual === undefined) problemas.push(`${caminho} sumiu depois da publicacao`)
    else if (hashDoConteudo(atual) !== hash) problemas.push(`${caminho} diverge do manifesto (publicacao interrompida ou edicao manual)`)
  }
  return problemas
}

/** Confere dados/manifesto-base.json contra os arquivos em raiz. Sem manifesto tambem e problema. */
export async function problemasDaPublicacao(raiz) {
  const ler = (caminho) => readFile(join(raiz, caminho), 'utf8').catch(() => undefined)
  let manifesto = null
  try {
    manifesto = JSON.parse(await ler('dados/manifesto-base.json'))
  } catch {
    // ausente ou ilegivel: problemasDoManifesto denuncia
  }
  const conteudos = {}
  for (const caminho of Object.keys(manifesto?.arquivos ?? {})) conteudos[caminho] = await ler(caminho)
  return problemasDoManifesto(manifesto, conteudos)
}
