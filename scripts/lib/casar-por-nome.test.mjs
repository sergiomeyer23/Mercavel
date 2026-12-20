import { describe, expect, it } from 'vitest'
import {
  casarOrfaos,
  marcaPeloNome,
  marcasConhecidas,
  saborEmSubconjunto,
  semContradicao,
  tamanhoBase,
  tamanhoExplicito,
  tokensDoNome,
  UNID,
} from './casar-por-nome.mjs'

describe('tamanhoExplicito', () => {
  it('converte para a unidade base', () => {
    expect(tamanhoExplicito('Arroz 5kg')).toEqual({ tipo: 'massa', valor: 5000 })
    expect(tamanhoExplicito('Leite 1,5 L')).toEqual({ tipo: 'volume', valor: 1500 })
    expect(tamanhoExplicito('Biscoito 500 g')).toEqual({ tipo: 'massa', valor: 500 })
  })
  it('devolve null sem tamanho', () => {
    expect(tamanhoExplicito('Banana prata')).toBeNull()
  })
  it('reconhece toda unidade do mapa UNID (unidade na regex sem entrada no mapa nao existe mais)', () => {
    for (const unidade of Object.keys(UNID)) {
      expect(tamanhoExplicito(`Produto 2 ${unidade}`), unidade).not.toBeNull()
    }
  })
  it('a unidade mais longa ganha da curta ("2 litros" e 2000 ml, nao 2 l)', () => {
    expect(tamanhoExplicito('Agua 2 litros')).toEqual({ tipo: 'volume', valor: 2000 })
    expect(tamanhoExplicito('Agua 2 litro')).toEqual({ tipo: 'volume', valor: 2000 })
  })
  it('entende "8 Unidades" como tamanho', () => {
    expect(tamanhoExplicito('Absorvente Intimus Super 8 Unidades')).toEqual({ tipo: 'unid', valor: 8 })
    expect(tamanhoExplicito('Sabonete Dove 90g 6 unidades')).toEqual({ tipo: 'unid', valor: 6 })
  })
  it('entende "1 Unidade" (singular) como tamanho — era o que derrubava o montar (run #42)', () => {
    expect(tamanhoExplicito('Esponja Abrasiva Multiuso Esfrebom 1 Unidade')).toEqual({ tipo: 'unid', valor: 1 })
    expect(tamanhoExplicito('Vassoura Pratic Casa Giratória 360 Unidade')).toEqual({ tipo: 'unid', valor: 360 })
  })
})

describe('tamanhoBase', () => {
  it('normaliza (q, u) do registro: 500g == 0,5kg, 1500ml == 1,5l', () => {
    expect(tamanhoBase(500, 'G')).toEqual({ tipo: 'massa', valor: 500 })
    expect(tamanhoBase(0.5, 'KG')).toEqual({ tipo: 'massa', valor: 500 })
    expect(tamanhoBase(1.5, 'L')).toEqual({ tipo: 'volume', valor: 1500 })
    expect(tamanhoBase(1500, 'ML')).toEqual({ tipo: 'volume', valor: 1500 })
    expect(tamanhoBase(8, 'UN')).toEqual({ tipo: 'unid', valor: 8 })
    expect(tamanhoBase(1, 'XX')).toBeNull()
  })
})

describe('semContradicao', () => {
  it('rejeita os 4 casamentos errados ao vivo', () => {
    expect(semContradicao('Margarina Delícia Sem Sal 500g', 'Margarina Delicia 500 g C/Sal Com Sal')).toMatch(/polaridade sal/)
    expect(semContradicao('Milho Verde Predilecta 170g Lata', 'Milho Verde Predilecta Sache 170 g Sache')).toMatch(/embalagem lata x sache/)
    expect(semContradicao('Espumante Garibaldi Moscatel Branco Sem Álcool 750ml', 'Espumante Moscatel Garibaldi Branco 750ml')).toMatch(
      /polaridade alcool/,
    )
    expect(semContradicao('Barra de Proteína Cookies & Cream Sem Açúcar Bold 60g', 'Barra de Proteína Bold Cookies Cream 60g')).toMatch(
      /polaridade acucar/,
    )
  })
  it('rejeita os 3 falsos positivos do matcher', () => {
    expect(semContradicao('Água Mineral Natural Crystal com Gás Garrafa 1,5l', 'Água Mineral Natural Crystal sem Gás Garrafa 1,5L')).toMatch(
      /polaridade gas/,
    )
    expect(semContradicao('Sabonete em Barra Dove Original 90g 6 unidades', 'Sabonete em Barra Dove Original 90g')).toMatch(/pacote 6 x 1/)
    expect(semContradicao('Tempero Receita Da Casa 450g S/Pimenta', 'Tempero Receita Da Casa com Pimenta 450g')).toMatch(/polaridade pimenta/)
  })
  it('deixa passar o par certo do tempero e os casos de omissão', () => {
    expect(semContradicao('Tempero Receita Da Casa 450g S/Pimenta', 'Tempero Receita de Casa sem Pimenta 450g')).toBeNull()
    expect(semContradicao('Leite Integral 1L', 'Leite Integral Sem Lactose 1L')).toMatch(/lactose/)
    expect(semContradicao('Água Mineral 500ml', 'Água Mineral com Gás 500ml')).toBeNull()
    expect(semContradicao('Refrigerante Coca-Cola Lata 310ml', 'Refrigerante Coca-Cola 310ml')).toBeNull()
    expect(semContradicao('Bala Fini Beijos 90g', 'Bala Fini Beijos de Morango 90g')).toBeNull()
  })
  it('sabor em subconjunto não rejeita, mas pede revisão', () => {
    expect(semContradicao('Iogurte Batavo 450g Pedaços Coco', 'Iogurte Batavo Pedaços 450g Coco e Abacaxi')).toBeNull()
    expect(saborEmSubconjunto('Iogurte Batavo 450g Pedaços Coco', 'Iogurte Batavo Pedaços 450g Coco e Abacaxi')).toBe(true)
    expect(saborEmSubconjunto('Coquetel Corote Baunilha com Limão 500ml', 'Coquetel Corote 500ml Limão')).toBe(true)
    expect(saborEmSubconjunto('Biscoito Passatempo Chocolate 130g', 'Biscoito Passatempo Morango 130g')).toBe(false)
    expect(semContradicao('Biscoito Passatempo Chocolate 130g', 'Biscoito Passatempo Morango 130g')).toMatch(/sabor disjunto/)
  })
})

describe('tokensDoNome', () => {
  it('tira marca, tamanho e palavras vazias', () => {
    expect(tokensDoNome('Café Pilão Torrado e Moído 500g', 'Pilão')).toEqual(['cafe', 'torrado', 'moido'])
  })
})

describe('marcaPeloNome (loja Mercafacil que manda o fabricante no lugar da marca)', () => {
  const conhecidas = marcasConhecidas(['Vida Macia', 'Qboa', 'Ypê', 'Festval', 'Geral', 'Ab'])
  it('troca o fabricante pela marca conhecida que aparece no nome', () => {
    expect(marcaPeloNome('Amaciante Vida Macia Infantil 500ml', 'Km Ind Quimica', conhecidas)).toBe('Vida Macia')
    expect(marcaPeloNome('Água Sanitária Q-BOA 2L', 'Anhembi S/A', conhecidas)).toBe('Qboa')
  })
  it('mantém a marca que já aparece no nome', () => {
    expect(marcaPeloNome('Detergente Líquido YPÊ 500ml', 'Ypê', conhecidas)).toBe('Ypê')
  })
  it('sem marca conhecida no nome, mantém a que veio', () => {
    expect(marcaPeloNome('Cera Liquida Bilho Facil 750ml', 'Km Ind Quimica', conhecidas)).toBe('Km Ind Quimica')
  })
  it('ignora marca genérica ou curta demais', () => {
    expect(marcaPeloNome('Flor Geral Ab Festval 1un', 'X', conhecidas)).toBe('X')
  })
})

describe('casarOrfaos com a marca do fabricante corrigida', () => {
  it('casa o item do Irani com o do Muffato depois de achar a marca pelo nome', () => {
    const conhecidas = marcasConhecidas(['Vida Macia'])
    const irani = { mercado: 'irani', ean: 'mf-irani-1', nome: 'Amaciante Vida Macia 500ml Camomila', marca: 'Km Ind Quimica' }
    const muffato = { mercado: 'muffato', ean: '7891', nome: 'Amaciante Vida Macia Camomila 500ml', marca: 'Vida Macia' }
    expect(casarOrfaos([irani, muffato])).toHaveLength(0)
    expect(casarOrfaos([{ ...irani, marca: marcaPeloNome(irani.nome, irani.marca, conhecidas) }, muffato])).toHaveLength(1)
  })
  it('palavras de enfeite (líquido, tradicional) não impedem o casamento', () => {
    const grupos = casarOrfaos([
      item('irani', 'mf-1', 'Detergente Líquido Limpol 500ml Neutro', 'Limpol'),
      item('muffato', '2', 'Detergente Limpol 500ml Neutro', 'Limpol'),
    ])
    expect(grupos).toHaveLength(1)
  })
  it('enfeite não apaga a diferença de sabor', () => {
    expect(
      casarOrfaos([
        item('irani', 'mf-1', 'Detergente Líquido Limpol 500ml Coco', 'Limpol'),
        item('muffato', '2', 'Detergente Limpol 500ml Neutro', 'Limpol'),
      ]),
    ).toHaveLength(0)
  })
})

const item = (mercado, ean, nome, marca) => ({ mercado, ean, nome, marca })

describe('casarOrfaos', () => {
  it('casa o mesmo produto com nomes parecidos e EANs diferentes', () => {
    const grupos = casarOrfaos([
      item('muffato', '1', 'Biscoito Recheado Passatempo Chocolate 130g', 'Passatempo'),
      item('atacadao', '2', 'Biscoito Passatempo Recheado Chocolate 130g', 'Passatempo'),
    ])
    expect(grupos).toHaveLength(1)
    expect(grupos[0].map((i) => i.mercado).sort()).toEqual(['atacadao', 'muffato'])
  })
  it('não casa sabores diferentes', () => {
    expect(
      casarOrfaos([
        item('muffato', '1', 'Biscoito Recheado Passatempo Chocolate 130g', 'Passatempo'),
        item('atacadao', '2', 'Biscoito Recheado Passatempo Morango 130g', 'Passatempo'),
      ]),
    ).toHaveLength(0)
  })
  it('não casa tamanhos diferentes', () => {
    expect(
      casarOrfaos([
        item('muffato', '1', 'Leite Condensado Moça 395g', 'Moça'),
        item('atacadao', '2', 'Leite Condensado Moça 270g', 'Moça'),
      ]),
    ).toHaveLength(0)
  })
  it('não casa quando só um é zero lactose', () => {
    expect(
      casarOrfaos([
        item('muffato', '1', 'Leite UHT Italac 1L', 'Italac'),
        item('atacadao', '2', 'Leite UHT Italac Zero Lactose 1L', 'Italac'),
      ]),
    ).toHaveLength(0)
  })
  it('na dúvida (dois candidatos iguais), não casa', () => {
    expect(
      casarOrfaos([
        item('muffato', '1', 'Maionese Hellmanns Tradicional 500g', 'Hellmanns'),
        item('atacadao', '2', 'Maionese Hellmanns Tradicional 500g', 'Hellmanns'),
        item('atacadao', '3', 'Maionese Hellmanns Tradicional 500g', 'Hellmanns'),
      ]),
    ).toHaveLength(0)
  })
  it('o portão dentro do matcher casa o tempero certo e barra o errado', () => {
    expect(
      casarOrfaos([
        item('irani', '1', 'Tempero Receita Da Casa 450g S/Pimenta', 'Ajinomoto'),
        item('atacadao', '2', 'Tempero Receita de Casa sem Pimenta 450g', 'Ajinomoto'),
      ]),
    ).toHaveLength(1)
    expect(
      casarOrfaos([
        item('irani', '1', 'Tempero Receita Da Casa 450g S/Pimenta', 'Ajinomoto'),
        item('atacadao', '2', 'Tempero Receita Da Casa com Pimenta 450g', 'Ajinomoto'),
      ]),
    ).toHaveLength(0)
  })
  it('o portão barra os casamentos errados ao vivo', () => {
    expect(
      casarOrfaos([
        item('muffato', '1', 'Margarina Delícia Sem Sal 500g', 'Delícia'),
        item('riviera', '2', 'Margarina Delicia 500g C/Sal', 'Delícia'),
      ]),
    ).toHaveLength(0)
    expect(
      casarOrfaos([
        item('muffato', '1', 'Milho Verde Predilecta 170g Lata', 'Predilecta'),
        item('riviera', '2', 'Milho Verde Predilecta Sache 170g', 'Predilecta'),
      ]),
    ).toHaveLength(0)
    expect(
      casarOrfaos([
        item('muffato', '1', 'Sabonete em Barra Dove Original 90g 6 unidades', 'Dove'),
        item('atacadao', '2', 'Sabonete em Barra Dove Original 90g', 'Dove'),
      ]),
    ).toHaveLength(0)
  })
  it('a porteira de tamanho do registro barra pacote x unidade', () => {
    const comTamanho = (mercado, ean, nome, marca, tamanho) => ({ mercado, ean, nome, marca, tamanho })
    expect(
      casarOrfaos([
        comTamanho('muffato', '1', 'Sabonete Dove Original 90g', 'Dove', { tipo: 'unid', valor: 6 }),
        comTamanho('atacadao', '2', 'Sabonete Dove Original 90g', 'Dove', { tipo: 'massa', valor: 90 }),
      ]),
    ).toHaveLength(0)
    expect(
      casarOrfaos([
        comTamanho('muffato', '1', 'Arroz Itasa 5kg', 'Itasa', { tipo: 'massa', valor: 5000 }),
        comTamanho('atacadao', '2', 'Arroz Itasa 5kg', 'Itasa', { tipo: 'massa', valor: 5000 }),
      ]),
    ).toHaveLength(1)
  })
  it('tipo 1 casa com TP1, mas nao com tipo 2', () => {
    expect(
      casarOrfaos([
        item('muffato', '1', 'Arroz Branco Tipo 1 Camil 5kg', 'Camil'),
        item('atacadao', '2', 'Arroz Branco TP1 Camil 5kg', 'Camil'),
      ]),
    ).toHaveLength(1)
    expect(semContradicao('Arroz Tipo 1 Camil 5kg', 'Arroz Tipo 2 Camil 5kg')).toMatch(/tipo 1 x tipo 2/)
    expect(
      casarOrfaos([
        item('muffato', '1', 'Arroz Branco Tipo 1 Camil 5kg', 'Camil'),
        item('atacadao', '2', 'Arroz Branco Tipo 2 Camil 5kg', 'Camil'),
      ]),
    ).toHaveLength(0)
  })
  it('fralda M nao casa com fralda G (o g de grama nao pode engolir o tamanho)', () => {
    expect(semContradicao('Fralda Pampers Confort Sec M 32un', 'Fralda Pampers Confort Sec G 32un')).toMatch(/tamanho m x g/)
    expect(
      casarOrfaos([
        item('muffato', '1', 'Fralda Pampers Confort Sec M 32un', 'Pampers'),
        item('atacadao', '2', 'Fralda Pampers Confort Sec G 32un', 'Pampers'),
      ]),
    ).toHaveLength(0)
  })
  it('enfeite de um lado so nao derruba o casamento (iodado, recheio)', () => {
    expect(
      casarOrfaos([
        item('muffato', '1', 'Sal Refinado Cisne 1kg', 'Cisne'),
        item('atacadao', '2', 'Sal Cisne Refinado Iodado 1kg', 'Cisne'),
      ]),
    ).toHaveLength(1)
    expect(
      casarOrfaos([
        item('muffato', '1', 'Biscoito Recheado Passatempo Chocolate 130g', 'Passatempo'),
        item('atacadao', '2', 'Biscoito Passatempo Recheio Chocolate 130g', 'Passatempo'),
      ]),
    ).toHaveLength(1)
  })
})
