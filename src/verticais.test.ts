import { describe, expect, it } from 'vitest'
import { BOMBAVEL, MEDIVEL, MERCAVEL, VERTICAIS } from './verticais'

describe('verticais', () => {
  it('são três, cada uma na sua rota', () => {
    expect(VERTICAIS).toHaveLength(3)
    expect(VERTICAIS.map((v) => v.rota)).toEqual(['/supermercados', '/bomba', '/medivel'])
    expect(new Set(VERTICAIS.map((v) => v.id)).size).toBe(3)
  })

  it('Mercavel não muda de cor: continua navy + verde', () => {
    expect(MERCAVEL.corDestaque).toBe('#2FBF71')
    expect(MERCAVEL.botao).toContain('bg-marca-600')
    expect(MERCAVEL.cartao).toContain('border-marca-200')
  })

  it('BombaVel é verde/amarelo da Petrobras + azul/amarelo do Ipiranga, sem laranja nem âmbar', () => {
    expect(BOMBAVEL.corDestaque).toBe('#009444')
    expect(BOMBAVEL.botao).toContain('bg-bomba-500')
    const tudo = [BOMBAVEL.botao, BOMBAVEL.cartao, BOMBAVEL.selo, BOMBAVEL.fundoClaro, BOMBAVEL.borda].join(' ')
    expect(tudo).not.toMatch(/amber|orange|laranja/)
    expect(tudo).not.toContain('#F59E0B')
  })

  it('Medivel é vermelha', () => {
    expect(MEDIVEL.corDestaque).toBe('#DC2626')
    expect(MEDIVEL.botao).toContain('bg-farma-600')
    expect(MEDIVEL.cartao).toContain('border-farma-200')
  })
})
