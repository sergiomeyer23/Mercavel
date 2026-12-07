// Logos das marcas que aparecem nos preços do BombaVel (bandeira do posto) e do Medivel (rede da farmácia).
// Os arquivos ficam em public/logos/postos e public/logos/farmacias; de onde cada um veio está em
// docs/verticais.md. Marca sem logo aqui não ganha imagem: o nome sempre aparece em texto do lado.

export interface Marca {
  nome: string
  /** caminho dentro de public/ */
  logo: string
}

function chave(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toUpperCase()
}

// chave = bandeira como vem da ANP, sem acento e em maiúsculas
const BANDEIRAS: Record<string, Marca> = {
  IPIRANGA: { nome: 'Ipiranga', logo: '/logos/postos/ipiranga.png' },
  RAIZEN: { nome: 'Raízen', logo: '/logos/postos/raizen.png' },
  VIBRA: { nome: 'Vibra', logo: '/logos/postos/vibra.png' },
  ULTRAGAZ: { nome: 'Ultragaz', logo: '/logos/postos/ultragaz.png' },
  'SUPERGASBRAS ENERGIA': { nome: 'Supergasbras', logo: '/logos/postos/supergasbras.png' },
  LIQUIGAS: { nome: 'Liquigás', logo: '/logos/postos/liquigas.png' },
  'COPA ENERGIA': { nome: 'Copa Energia', logo: '/logos/postos/copa-energia.png' },
}

const FARMACIAS: Record<string, Marca> = {
  ESTRELA: { nome: 'Farmácias Estrela', logo: '/logos/farmacias/estrela.png' },
  'SAO JOAO': { nome: 'Farmácias São João', logo: '/logos/farmacias/sao-joao.png' },
  'PRECO POPULAR': { nome: 'Farmácia Preço Popular', logo: '/logos/farmacias/preco-popular.png' },
  'PAGUE MENOS': { nome: 'Pague Menos', logo: '/logos/farmacias/pague-menos.png' },
}

/** Logo da bandeira do posto, ou null (bandeira branca, ou marca ainda sem logo). */
export function marcaDoPosto(bandeira: string): Marca | null {
  return BANDEIRAS[chave(bandeira)] ?? null
}

/** Logo da rede de farmácia, ou null. */
export function marcaDaFarmacia(farmacia: string): Marca | null {
  return FARMACIAS[chave(farmacia)] ?? null
}

/** Todas as logos cadastradas (o teste confere se os arquivos existem). */
export const TODAS_AS_MARCAS: Marca[] = [...Object.values(BANDEIRAS), ...Object.values(FARMACIAS)]
