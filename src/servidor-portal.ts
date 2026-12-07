// Lê, só no servidor (build), as bases de combustível e de farmácia para o resumo do portal.
// Nada daqui vai pro navegador: a home só recebe o resumo já pronto.
import postosJson from './data/postos.json'
import estrela from './data/farmacia-precos-estrela.json'
import saoJoao from './data/farmacia-precos-sao-joao.json'
import precoPopular from './data/farmacia-precos-preco-popular.json'
import pagueMenos from './data/farmacia-precos-pague-menos.json'
import { resumoPrecos, validarPrecosFarmacia } from './farmacia'
import { validarPostos } from './postos'
import { montarResumoPortal } from './resumo-portal'
import { resumoHomeNoServidor } from './servidor'

export function resumoPortalNoServidor() {
  const farmacia = resumoPrecos(validarPrecosFarmacia([...estrela, ...saoJoao, ...precoPopular, ...pagueMenos]))
  return montarResumoPortal(resumoHomeNoServidor(), validarPostos(postosJson), farmacia)
}
