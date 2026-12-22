import { NextResponse } from 'next/server'
import { PARTES_DE_REMEDIO, parteDoEan } from '../../../../remedios'
import { remediosNoServidor } from '../../../../remedios-servidor'

// Uma parte inteira dos preços, gerada no build. Quem pede uma parte não revela qual remédio procura
// (ver src/remedios.ts).
export const dynamic = 'force-static'
export const dynamicParams = false

export function generateStaticParams() {
  return Array.from({ length: PARTES_DE_REMEDIO }, (_, i) => ({ parte: String(i) }))
}

export async function GET(_: Request, { params }: { params: Promise<{ parte: string }> }) {
  const parte = Number((await params).parte)
  return NextResponse.json((await remediosNoServidor()).filter((r) => parteDoEan(r.ean) === parte))
}
