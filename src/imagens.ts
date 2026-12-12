// Fotos do site e a autoria de cada uma. As lojas de Cascavel vêm do Google Maps; as do vídeo da Home
// (FOTOS_DO_VIDEO) vêm do Wikimedia Commons com licença livre. Tudo aparece na página /creditos e quem usa
// uma foto mostra a legenda com link pra origem. Foto de outro lugar seria ilustrativa (ilustrativa: true).
//
// As imagens ficam em public/fotos/<id>.jpg (1400 px, topo das páginas) e <id>-p.jpg (640 px, cartões).

export interface Foto {
  /** o que a foto mostra, em uma frase curta (vira a legenda) */
  legenda: string
  autor: string
  licenca: string
  /** página da foto no Wikimedia Commons */
  fonte: string
  /** true quando a foto é de outro lugar/estabelecimento e só ilustra o assunto */
  ilustrativa: boolean
  /** parte da foto que fica à vista quando ela é cortada em faixa larga (object-position) */
  posicao: string
}

const commons = (titulo: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(titulo.replace(/ /g, '_'))}`
const maps = (busca: string) => `https://www.google.com/maps/search/${encodeURIComponent(busca)}`

// Imagens do Google Maps: a fachada de cada loja em Cascavel, como aparece na ficha do lugar. O Google é
// o dono do mapa e das fotos do Maps (os autores são os usuários que as enviaram); o link leva à ficha.
const DO_MAPS = { autor: 'Fotos do Google Maps', licenca: '© Google e colaboradores do Maps' }

export const FOTOS = {
  'mercado-festval': {
    ...DO_MAPS,
    legenda: 'Festval, Av. Brasil, Cascavel (PR)',
    fonte: maps('Festval Av. Brasil 4967 Cascavel PR'),
    ilustrativa: false,
    posicao: 'center 30%',
  },
  'mercado-muffato': {
    ...DO_MAPS,
    legenda: 'Super Muffato, Av. Brasil, Cascavel (PR)',
    fonte: maps('Super Muffato Av. Brasil 7210 Cascavel PR'),
    ilustrativa: false,
    posicao: 'center 22%',
  },
  'mercado-irani': {
    ...DO_MAPS,
    legenda: 'Irani Supermercados, Av. Brasil, Cascavel (PR)',
    fonte: maps('Supermercado Irani Av. Brasil 1479 Cascavel PR'),
    ilustrativa: false,
    posicao: 'center 35%',
  },
  'mercado-puppo': {
    autor: 'Super Puppo',
    licenca: '© Super Puppo',
    legenda: 'Super Puppo, Jd. Presidente, Cascavel (PR)',
    fonte: 'https://superpuppo.com.br/lojas',
    ilustrativa: false,
    posicao: 'center 40%',
  },
  'posto-ipiranga': {
    ...DO_MAPS,
    legenda: 'Posto Ipiranga, Av. Brasil, Cascavel (PR)',
    fonte: maps('Posto Ipiranga Av. Brasil 2049 Cascavel PR'),
    ilustrativa: false,
    posicao: 'center 50%',
  },
  'posto-shell': {
    ...DO_MAPS,
    legenda: 'Posto Shell, Av. Brasil, Cascavel (PR)',
    fonte: maps('Shell Av. Brasil 8160 Cascavel PR'),
    ilustrativa: false,
    posicao: 'center 50%',
  },
  'posto-petrobras': {
    ...DO_MAPS,
    legenda: 'Posto Petrobras, Centro, Cascavel (PR)',
    fonte: maps('Posto Petrobras R. Paraná 1591 Cascavel PR'),
    ilustrativa: false,
    posicao: 'center 30%',
  },
  'farmacia-saojoao': {
    ...DO_MAPS,
    legenda: 'Farmácia São João, Av. Tancredo Neves, Cascavel (PR)',
    fonte: maps('Farmácia São João Av. Tancredo Neves 2119 Cascavel PR'),
    ilustrativa: false,
    posicao: 'center 62%',
  },
  'farmacia-estrela': {
    ...DO_MAPS,
    legenda: 'Farmácias Estrela, Av. Brasil, Cascavel (PR)',
    fonte: maps('Farmácia Estrela Av. Brasil 4372 Cascavel PR'),
    ilustrativa: false,
    posicao: 'center 22%',
  },
  'farmacia-panvel': {
    autor: 'Guia Cascavel',
    licenca: '© cascavel.net.br',
    legenda: 'Panvel Farmácias, Centro, Cascavel (PR)',
    fonte: 'https://cascavel.net.br/sobre/panvel-farmacias-cascavel-pr2',
    ilustrativa: false,
    posicao: 'center 40%',
  },
} satisfies Record<string, Foto>

export type IdFoto = keyof typeof FOTOS

// fotos usadas só dentro do vídeo de fundo da Home (public/video/cascavel-ambiente.mp4): só aparecem nos créditos
export const FOTOS_DO_VIDEO: (Omit<Foto, 'posicao'> & { titulo: string })[] = [
  {
    titulo: 'Fotos do Centro de Cascavel',
    legenda: 'Centro de Cascavel ao entardecer',
    autor: 'Fabio Covaleski',
    licenca: 'CC BY-SA 4.0',
    fonte: commons('Fotos do Centro de Cascavel.jpg'),
    ilustrativa: false,
  },
  {
    titulo: 'Foto da Praça do Migrante tirada a noite com Drone por Fabio Covaleski',
    legenda: 'Praça do Migrante, Cascavel, à noite',
    autor: 'Fabio Covaleski',
    licenca: 'CC BY-SA 4.0',
    fonte: commons('Foto da Praça do Migrante tirada a noite com Drone por Fabio Covaleski.jpg'),
    ilustrativa: false,
  },
  {
    titulo: 'Cascavel-Vista aérea',
    legenda: 'Vista aérea de Cascavel',
    autor: 'Claiton Biaggi',
    licenca: 'Domínio público',
    fonte: commons('Cascavel-Vista aérea.jpg'),
    ilustrativa: false,
  },
  {
    titulo: 'Fotos do Centro de Cascavel Noite By Drone',
    legenda: 'Centro de Cascavel à noite, de drone',
    autor: 'Fabio Covaleski',
    licenca: 'CC BY-SA 4.0',
    fonte: commons('Fotos do Centro de Cascavel Noite By Drone.jpg'),
    ilustrativa: false,
  },
  {
    titulo: 'Vista de Cascavel (Paraná)',
    legenda: 'Vista de Cascavel',
    autor: 'Usuário 7246301@N05 do Flickr',
    licenca: 'CC BY-SA 2.0',
    fonte: commons('Vista de Cascavel (Paraná).jpg'),
    ilustrativa: false,
  },
]

export const fotoGrande = (id: IdFoto) => `/fotos/${id}.jpg`
export const fotoPequena = (id: IdFoto) => `/fotos/${id}-p.jpg`

// fotos de cada vertical, na ordem em que o carrossel as mostra
export const FOTOS_POR_VERTICAL = {
  mercavel: ['mercado-festval', 'mercado-muffato', 'mercado-irani'],
  bombavel: ['posto-ipiranga', 'posto-shell', 'posto-petrobras'],
  medivel: ['farmacia-saojoao', 'farmacia-estrela', 'farmacia-panvel'],
} as const satisfies Record<string, readonly IdFoto[]>

export type Vertical = keyof typeof FOTOS_POR_VERTICAL

// foto do próprio mercado (só os que temos): a página /mercado/<slug> mostra a loja
export const FOTO_DO_MERCADO: Record<string, IdFoto> = {
  festval: 'mercado-festval',
  muffato: 'mercado-muffato',
  irani: 'mercado-irani',
  puppo: 'mercado-puppo',
}
