// Lê, só no servidor (build), as bases de combustível e de farmácia e devolve os resumos das telas
// Categorias, Mercados e Economia (`/dashboard`). Nada daqui vai pro navegador além do resumo.
import postosJson from './data/postos.json'
import estrela from './data/farmacia-precos-estrela.json'
import saoJoao from './data/farmacia-precos-sao-joao.json'
import precoPopular from './data/farmacia-precos-preco-popular.json'
import pagueMenos from './data/farmacia-precos-pague-menos.json'
import { validarPrecosFarmacia } from './farmacia'
import { validarPostos } from './postos'
import { resumirFarmacias, resumirPostos } from './resumo-verticais'

export function resumoVerticaisNoServidor() {
  return {
    postos: resumirPostos(validarPostos(postosJson)),
    farmacias: resumirFarmacias(validarPrecosFarmacia([...estrela, ...saoJoao, ...precoPopular, ...pagueMenos])),
  }
}
