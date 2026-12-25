'use client'

import dynamic from 'next/dynamic'
import './natal.css'
import type { DadosPortal } from '../servidor-portal'
import type { Modelo } from './tema'

const TELAS = {
  iluminada: dynamic(() => import('./CascavelIluminada')),
  ceia: dynamic(() => import('./MesaDaCeia')),
  presente: dynamic(() => import('./PresenteDeNatal')),
  arvore: dynamic(() => import('./CascavelAcendeu')),
}

export default function PortalDeNatal({ modelo, dados }: { modelo: Modelo; dados: DadosPortal }) {
  const Tela = TELAS[modelo]
  return <Tela dados={dados} />
}
