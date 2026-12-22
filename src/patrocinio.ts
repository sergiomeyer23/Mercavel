// Espaço patrocinado, desligado: com a lista vazia nada aparece no site.
//
// Antes de ligar:
// 1. trocar a hospedagem pra um plano que permita uso comercial (o gratuito da Vercel não permite);
// 2. tirar da página de privacidade a frase que diz que o Mercavel não tem anúncios (o teste cobra isso);
// 3. o anúncio nunca muda a ordem dos preços e sempre leva o rótulo "Anúncio".

export interface Patrocinio {
  empresa: string
  texto: string
  /** https:// */
  link: string
  /** AAAA-MM-DD, os dois dias entram */
  inicio: string
  fim: string
  lugares: LugarDoPatrocinio[]
}

export type LugarDoPatrocinio = 'quedas' | 'supermercados'

export const PATROCINIOS: Patrocinio[] = []

export function patrocinioDoLugar(lugar: LugarDoPatrocinio, hoje: string | null, lista = PATROCINIOS): Patrocinio | null {
  if (hoje === null) return null
  return (
    lista.find((p) => p.lugares.includes(lugar) && p.inicio <= hoje && hoje <= p.fim && p.link.startsWith('https://')) ?? null
  )
}
