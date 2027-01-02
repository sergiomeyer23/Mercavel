// Cenários das figuras do despacho da home. Preços INVENTADOS para o teste: só o build com
// MERCAVEL_HARNESS_E2E=1 os inclui (next.config.ts), nunca o de produção.
import type { EstadoDaSecao } from '../src/components/portal/SecaoDiferencas'
import type { DiferencasDaHome } from '../src/diferencas-home'
import type { DiferencaPortal, PrecoDaDiferenca } from '../src/resumo-portal'
import type { DadosPortal } from '../src/servidor-portal'

const COLETA = '2027-01-01T17:32:22.339Z'
const COLETA_VELHA = '2026-12-20T17:32:22.339Z'

type Oferta = [preco: number, mercado: string]

function criarDiferenca(
  id: string,
  nome: string,
  [menorPreco, menorMercado]: Oferta,
  [maiorPreco, maiorMercado]: Oferta,
  coletaDoMenor = COLETA,
): DiferencaPortal {
  const diferenca = Math.round((maiorPreco - menorPreco) * 100) / 100
  return {
    id,
    nome,
    imagem: null,
    categoria: 'cat-mercearia',
    subcategoria: null,
    menor: criarPreco(menorPreco, menorMercado, coletaDoMenor),
    maior: criarPreco(maiorPreco, maiorMercado, COLETA),
    diferenca,
  }
}

function criarPreco(preco: number, mercado: string, coletadoEm: string): PrecoDaDiferenca {
  return { preco, mercado, coleta: `${coletadoEm.slice(8, 10)}/${coletadoEm.slice(5, 7)}`, coletadoEm }
}

const ARROZ = criarDiferenca('teste-arroz', 'Arroz branco 5 kg', [21.9, 'Atacadão'], [29.9, 'Muffato'])
const CAFE = criarDiferenca('teste-cafe', 'Café em pó 500 g', [16.9, 'Festval'], [24.9, 'Muffato'])
const LEITE = criarDiferenca('teste-leite', 'Leite integral 1 L', [4.79, 'Atacadão'], [6.99, 'Festval'])
const OLEO = criarDiferenca('teste-oleo', 'Óleo de soja 900 ml', [6.49, 'Festval'], [8.99, 'Muffato'])
const WHISKY = criarDiferenca('teste-whisky', 'Whisky escocês 1 L', [89.9, 'Atacadão'], [139.9, 'Festval'])
const AZEITE = criarDiferenca(
  'teste-azeite',
  'Azeite extravirgem 500 ml',
  [34.9, 'Muffato'],
  [52.9, 'Festval'],
)
const FRALDA = criarDiferenca('teste-fralda', 'Fralda G 60 unidades', [62.9, 'Atacadão'], [78.9, 'Muffato'])
const PICANHA = criarDiferenca('teste-picanha', 'Picanha bovina 1 kg', [64.9, 'Festval'], [79.9, 'Muffato'])

// A ordem da cesta é a das figuras, entregue pronta: pela regra, o café viria antes do arroz.
const DIFERENCAS: DiferencasDaHome = {
  'cesta-basica': [ARROZ, CAFE, LEITE, OLEO],
  'maior-diferenca': [WHISKY, AZEITE, FRALDA, PICANHA],
  'menor-preco': [LEITE, OLEO, CAFE, ARROZ],
}
const SEM_DIFERENCAS: DiferencasDaHome = { 'cesta-basica': [], 'maior-diferenca': [], 'menor-preco': [] }

const NOME_LONGO = criarDiferenca(
  'teste-nome-longo',
  'Arroz branco agulhinha tipo 1 longo fino polido selecionado safra especial pacote econômico família 5 kg',
  [1021.9, 'Supermercado Irmãos Unidos do Oeste'],
  [1129.9, 'Hipermercado Cidade Nova de Cascavel'],
  COLETA_VELHA,
)
const COM_PRECO_HERDADO = criarDiferenca(
  'teste-arroz',
  'Arroz branco 5 kg',
  [21.9, 'Atacadão'],
  [29.9, 'Muffato'],
  '2026-12-30T17:32:22.339Z',
)

function emColetaVelha(item: DiferencaPortal): DiferencaPortal {
  return {
    ...item,
    menor: criarPreco(item.menor.preco, item.menor.mercado, COLETA_VELHA),
    maior: criarPreco(item.maior.preco, item.maior.mercado, COLETA_VELHA),
  }
}

interface CenarioDaHome {
  estado: EstadoDaSecao
  diferencasDaHome: DiferencasDaHome
  atualizadoEm: string
}

const PADRAO: CenarioDaHome = { estado: 'pronto', diferencasDaHome: DIFERENCAS, atualizadoEm: COLETA }

const CENARIOS: Record<string, CenarioDaHome> = {
  padrao: PADRAO,
  carregando: { ...PADRAO, estado: 'carregando' },
  erro: { ...PADRAO, estado: 'erro' },
  vazio: { ...PADRAO, diferencasDaHome: SEM_DIFERENCAS },
  'coleta-velha': {
    ...PADRAO,
    diferencasDaHome: { ...DIFERENCAS, 'cesta-basica': DIFERENCAS['cesta-basica'].map(emColetaVelha) },
    atualizadoEm: COLETA_VELHA,
  },
  'preco-herdado': {
    ...PADRAO,
    diferencasDaHome: { ...DIFERENCAS, 'cesta-basica': [COM_PRECO_HERDADO, CAFE, LEITE, OLEO] },
  },
  'nome-longo': {
    ...PADRAO,
    diferencasDaHome: { ...DIFERENCAS, 'cesta-basica': [NOME_LONGO, CAFE, LEITE, OLEO] },
  },
}

/** Dados reais por baixo; o cenário troca só o que as figuras fixam. */
export function montarCenarioDaHome(
  nome: string,
  reais: DadosPortal,
): { dados: DadosPortal; estado: EstadoDaSecao } {
  const cenario = CENARIOS[nome]
  if (!cenario)
    throw new Error(`recebeu o cenário "${nome}", esperava um de: ${Object.keys(CENARIOS).join(', ')}`)
  const { resumo } = reais
  return {
    estado: cenario.estado,
    dados: {
      ...reais,
      resumo: {
        ...resumo,
        mercavel: { ...resumo.mercavel, produtos: 5507, mercados: 7 },
        bombavel: { ...resumo.bombavel, postos: 35 },
        medivel: { ...resumo.medivel, precos: 73482 },
      },
      radar: { ...reais.radar, economia: { ...reais.radar.economia, percentual: 16, produtos: 5507 } },
      diferencas: [ARROZ, CAFE, LEITE, OLEO],
      diferencasDaHome: cenario.diferencasDaHome,
      atualizadoEm: cenario.atualizadoEm,
    },
  }
}
