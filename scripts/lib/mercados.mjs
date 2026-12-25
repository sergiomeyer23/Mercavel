// Mercados coletados. Ordem = preferencia pra escolher nome e categoria do produto na base.
const CEP_CASCAVEL = '85810-000'

// clube: programa com preco proprio publicado sem login, na mesma pagina que a coleta le.
// clubeNoEncarte: programa com preco publicado so no encarte oficial (dados/encartes-clube.json).
// Fontes e pendencias em docs/clubes.md.
export const MERCADOS = {
  muffato: {
    base: 'https://www.supermuffato.com.br',
    site: 'https://www.supermuffato.com.br',
    clubeNoEncarte: 'ClubeFato',
    // lojas de Cascavel (17 Comercial, 22 Parana), em ordem de preferencia. Sem canal o site responde Londrina.
    canais: [17, 22],
  },
  // O catalogo mostra o vendedor padrao (sem estoque em quase tudo). Preco e estoque de Cascavel
  // saem da simulacao de carrinho, com as lojas da regiao.
  festval: {
    base: 'https://www.festval.com',
    site: 'https://www.festval.com',
    simulacao: { cep: CEP_CASCAVEL, vendedores: ['meufestvalcarlosgomes', 'meufestvalcatuai', '1'] },
  },
  // No catalogo o preco vem zerado pra maioria dos itens. A simulacao devolve a loja de retirada de
  // Cascavel; o que nao tem preco la nao e' vendido la, entao sai.
  atacadao: {
    base: 'https://www.atacadao.com.br/io',
    site: '',
    clubeNoEncarte: 'Meu Atacadão',
    simulacao: { cep: CEP_CASCAVEL, vendedores: ['1'] },
  },
  // Lojas da plataforma Mercafacil (sem EAN na API: casam pelo segundo passe, por marca + tamanho + nome).
  // Irani: loja online da Av. Brasil, em Cascavel. Se o site bloquear a coleta, cai nas ofertas do dia.
  irani: {
    tipo: 'mercafacil',
    base: 'https://www.irani.delivery',
    loja: 'pacaembu',
    site: 'https://www.irani.delivery',
    clube: 'Clubi',
    ofertasDoDia: true,
  },
  riviera: {
    tipo: 'mercafacil',
    base: 'https://www.rmaisdelivery.com.br',
    loja: '1',
    site: 'https://www.rmaisdelivery.com.br',
    clube: 'Clube Riviera',
  },
  // Super Puppo GO: loja online unica (R. Padre Anchieta, Cascavel).
  puppo: {
    tipo: 'mercafacil',
    base: 'https://www.superpuppogo.com.br',
    loja: 'loja-01',
    site: 'https://www.superpuppogo.com.br',
  },
  // Instabuy, sem código de barras. Por último na ordem, pra não mudar nome nem id de produto que já existe.
  // Não passa pelo varrer-catalogo: tem leitura própria (ler-muffatao.mjs -> dados/muffatao.json)
  muffatao: { leituraPropria: true, site: 'https://muffataosupermercado.instabuy.com.br' },
}

export const ORDEM_DOS_MERCADOS = Object.keys(MERCADOS)
