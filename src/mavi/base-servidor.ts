import manifestoJson from '../../dados/manifesto-base.json'
import carnesJson from '../data/carnes.json'
import postosJson from '../data/postos.json'
import { validarPostos } from '../postos'
import { coletasDoServidor, mercadosDoServidor, precosDoServidor, produtosDoServidor } from '../servidor'
import { criarBaseMavi, type BaseMavi, type CorteBase } from './base'

// Singleton por processo da função. A base só muda com novo deploy; os índices
// são montados uma vez e reaproveitados entre requisições aquecidas.
let base: BaseMavi | null = null

interface ManifestoBase {
  geradoEm?: string
  arquivos?: Record<string, string>
}

function versaoDaBase(): string {
  const manifesto = manifestoJson as ManifestoBase
  const produtos = manifesto.arquivos?.['src/data/products.json']?.slice(0, 12) ?? 'sem-hash'
  const precos = manifesto.arquivos?.['src/data/prices.json']?.slice(0, 12) ?? 'sem-hash'
  return `${manifesto.geradoEm ?? 'sem-data'}:${produtos}:${precos}`
}

export function baseMaviNoServidor(): BaseMavi {
  if (!base) {
    const carnes = carnesJson as unknown as {
      cortes: CorteBase[]
      coletas: Record<string, string>
    }
    base = criarBaseMavi({
      produtos: produtosDoServidor,
      precos: precosDoServidor,
      mercados: mercadosDoServidor,
      coletas: coletasDoServidor,
      versao: versaoDaBase(),
      cortes: carnes.cortes,
      coletasCarnes: carnes.coletas,
      postos: validarPostos(postosJson),
    })
  }
  return base
}
