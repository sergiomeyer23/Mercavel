import { describe, expect, it } from 'vitest'
import { CATEGORIAS_FARMACIA, categoriaDoProduto } from './categorias-farmacia'

describe('categoriaDoProduto', () => {
  const casos: [string, string, string][] = [
    ['Loxonin 60mg 15 Comprimidos', 'Loxonin', 'medicamentos'],
    ['Eritromax 4000ui/Ml Solução Injetável + 12 Seringas Preenchidas 1ml', 'Eritromax', 'medicamentos'],
    ['Xarope Vick Sabor Mel 100ml', 'Vick', 'medicamentos'],
    ['Whey 100% Integralmedica Sabor Baunilha 900gr', 'Integralmedica', 'vitaminas'],
    ['Vitamina E Lavitan 400UI 30 Cápsulas', 'Lavitan', 'vitaminas'],
    ['Protetor Solar Facial Sunmax Fluid FPS55 60ml', 'Sunmax', 'pele'],
    ['Shampoo Infantil Baruel Baby Suave 210ml', 'Baruel Baby', 'bebe'],
    ['Fralda Huggies G Máxima Proteção 58 Unidades', 'Huggies', 'bebe'],
    ['Fralda-Calça MamyPoko Dia & Noite XXG 22 Unidades', 'Mamypoko', 'bebe'],
    ['Fralda Tena Dermacare Slip Geriatrica G 8 Unidades', 'Tena', 'higiene'],
    ['Sonda Endotraqueal Solidor sem Balão 5.0mm', 'Solidor', 'ortopedia'],
    ['Condicionador OX Colágeno 500ml', 'Ox', 'cabelos'],
    ['Perfume Mon Paris Eau de Parfum Feminino 50ml', 'Yves Saint Laurent', 'perfumes'],
    ['Esmalte Impala Glitter Sublime 7,5ml', 'Impala', 'maquiagem'],
    ['Creme Dental Alva Bioativo 90gr Relax', 'Alva', 'higiene'],
    ['Absorvente Always Noite Seca com Abas 16 Unidades', 'Always', 'higiene'],
    ['Meia Calça Attiva Média Compressão 18-21', 'Attiva', 'ortopedia'],
    ['Aparelho de Pressão Braço Omron HEM-7530', 'Omron', 'ortopedia'],
    ['Acessório de Cabelo Amarrador de Meia Preto', 'Ricca', 'cabelos'],
    ['Absorvente São João Multiuso com Fita Adesiva 20 Unidades', 'São João', 'higiene'],
    ['Chocolate Lacta Diamante Negro Ao Leite 28g', 'Lacta', 'alimentos'],
    ['Boneca Barbie Donzelas Surpresa Mattel', 'Mattel', 'variedades'],
    ['Produto Esquisito Sem Pistas', 'Marca X', 'outros'],
  ]
  it.each(casos)('%s -> %s', (nome, marca, esperado) => {
    expect(categoriaDoProduto(nome, marca)).toBe(esperado)
  })

  it('o resultado é sempre uma categoria conhecida', () => {
    const ids = new Set(CATEGORIAS_FARMACIA.map((c) => c.id))
    for (const [nome, marca] of casos) expect(ids.has(categoriaDoProduto(nome, marca))).toBe(true)
  })
})
