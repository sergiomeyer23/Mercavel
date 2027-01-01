/** Singular aproximado de palavra já normalizada: "limoes" -> "limao", "paes" -> "pao". */
export function singularizar(palavra: string): string {
  if (palavra.length < 4) return palavra
  if (/[oa]es$/.test(palavra)) return palavra.replace(/[oa]es$/, 'ao')
  if (/eses$/.test(palavra)) return palavra.replace(/eses$/, 'es')
  if (/[aeo]res$/.test(palavra)) return palavra.replace(/es$/, '')
  if (/ais$/.test(palavra)) return palavra.replace(/ais$/, 'al')
  return palavra.replace(/s$/, '')
}
