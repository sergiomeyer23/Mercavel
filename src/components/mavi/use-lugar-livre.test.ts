import { describe, expect, it } from 'vitest'
import { acharTopoLivre } from './use-lugar-livre'

describe('acharTopoLivre', () => {
  it('sem nada na coluna, fica no canto', () => {
    expect(acharTopoLivre([], 776, 48)).toBe(776)
  })

  it('sobe até o vão mais próximo do canto', () => {
    const ocupadas = [
      { topo: 690, base: 734 },
      { topo: 790, base: 814 },
    ]
    expect(acharTopoLivre(ocupadas, 776, 48)).toBe(740)
  })

  it('desce um pouco quando o vão de baixo é o mais próximo', () => {
    expect(acharTopoLivre([{ topo: 740, base: 784 }], 776, 48)).toBe(786)
  })

  it('a pílula conta inteira: vão que só existe entre as letras não serve', () => {
    // botão termina em 745; a pílula começa em 790 e as letras dela só em 795
    const botao = { topo: 600, base: 745 }
    expect(acharTopoLivre([botao, { topo: 790, base: 900 }], 776, 48)).toBeNull()
  })

  it('vão justo em fração de pixel serve: 48 do avatar e 2 de folga de cada lado', () => {
    const botao = { topo: 703.3, base: 747.3 }
    const pilula = { topo: 799.3, base: 823.3 }
    expect(acharTopoLivre([botao, pilula], 780, 48)).toBeCloseTo(749.3, 5)
  })

  it('não estaciona longe do canto, mesmo com vão livre lá em cima', () => {
    expect(acharTopoLivre([{ topo: 700, base: 900 }], 776, 48)).toBeNull()
  })

  it('vão apertado não serve', () => {
    const ocupadas = [
      { topo: 400, base: 745 },
      { topo: 790, base: 814 },
    ]
    expect(acharTopoLivre(ocupadas, 776, 48)).toBeNull()
  })
})
