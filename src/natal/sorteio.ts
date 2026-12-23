/** sorteio com semente fixa: o desenho sai sempre igual */
export function sorteio(semente: number) {
  let s = semente
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}
