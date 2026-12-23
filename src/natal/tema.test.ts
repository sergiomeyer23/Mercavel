import { describe, expect, it } from 'vitest'
import { FIM, INICIO, lerModelo, modeloDoEndereco, modeloNaData } from './tema'

describe('tema de Natal', () => {
  it('vale do início até o instante do fim, no horário de Brasília', () => {
    expect(modeloNaData('ceia', new Date(Date.parse(INICIO) - 1))).toBeNull()
    expect(modeloNaData('ceia', new Date(INICIO))).toBe('ceia')
    expect(modeloNaData('ceia', new Date(Date.parse(FIM) - 1))).toBe('ceia')
    expect(modeloNaData('ceia', new Date(FIM))).toBeNull()
  })

  it('sem modelo configurado (ou com nome errado) a home fica como sempre', () => {
    expect(lerModelo(undefined)).toBeNull()
    expect(lerModelo('neve')).toBeNull()
    expect(modeloNaData(null, new Date(INICIO))).toBeNull()
  })

  it('a prévia lê o modelo do endereço', () => {
    expect(modeloDoEndereco('')).toBeUndefined()
    expect(modeloDoEndereco('?natal=1')).toBe('iluminada')
    expect(modeloDoEndereco('?natal=3')).toBe('presente')
    expect(modeloDoEndereco('?natal=4')).toBe('arvore')
    expect(modeloDoEndereco('?natal=0')).toBeNull()
    expect(modeloDoEndereco('?natal=9')).toBeNull()
  })
})
