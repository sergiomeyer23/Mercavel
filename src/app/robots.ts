import type { MetadataRoute } from 'next'
import { regrasDoRobots, urlDoSite } from '../seo'

export default function robots(): MetadataRoute.Robots {
  return regrasDoRobots(urlDoSite())
}
