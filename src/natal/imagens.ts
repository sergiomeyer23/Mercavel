// As imagens do tema de Natal são feitas pelo Sérgio. Cada uma tem lugar e nome fixos em public/natal/<pasta>/:
// o arquivo entrou na pasta, entrou na tela, sem mexer no código. Sem arquivo, aparece o espaço provisório.
// A lista completa, com medidas e textos prontos, está em src/natal/IMAGENS.md.

export const IMAGENS_DE_NATAL = [
  '1-cascavel/fundo-computador',
  '1-cascavel/fundo-celular',
  '2-ceia/mesa-computador',
  '2-ceia/mesa-celular',
  '3-presente/mercavel',
  '3-presente/bombavel',
  '3-presente/medivel',
] as const
export type ImagemDeNatal = (typeof IMAGENS_DE_NATAL)[number]

/** se houver mais de um formato com o mesmo nome, vale o primeiro desta ordem */
export const FORMATOS_DE_IMAGEM = ['avif', 'webp', 'png', 'jpg', 'jpeg'] as const

/** o endereço de cada imagem que já está na pasta */
export type ImagensProntas = Partial<Record<ImagemDeNatal, string>>

export function acharImagens(existe: (caminho: string) => boolean): ImagensProntas {
  const prontas: ImagensProntas = {}
  for (const nome of IMAGENS_DE_NATAL) {
    const formato = FORMATOS_DE_IMAGEM.find((f) => existe(`natal/${nome}.${f}`))
    if (formato) prontas[nome] = `/natal/${nome}.${formato}`
  }
  return prontas
}
