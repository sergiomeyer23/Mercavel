import type { MetadataRoute } from 'next'
import { entradasDoSitemap, urlDoSite } from '../seo'
import { categoriasDoServidor, mercadosDoServidor, produtosDoServidor, ultimaColetaNoServidor } from '../servidor'

// gerado no build, com todas as páginas de produto
export default function sitemap(): MetadataRoute.Sitemap {
  return entradasDoSitemap(
    urlDoSite(),
    { categorias: categoriasDoServidor, mercados: mercadosDoServidor, produtos: produtosDoServidor },
    ultimaColetaNoServidor(),
  )
}
