'use client'

import './natal.css'
import type { DadosPortal } from '../servidor-portal'
import CascavelAcendeu from './CascavelAcendeu'
import CascavelIluminada from './CascavelIluminada'
import MesaDaCeia from './MesaDaCeia'
import PapelDePresente from './PresenteDeNatal'
import type { Modelo } from './tema'

const TELAS = {
  iluminada: CascavelIluminada,
  ceia: MesaDaCeia,
  presente: PapelDePresente,
  arvore: CascavelAcendeu,
}

export default function PortalDeNatal({ modelo, dados }: { modelo: Modelo; dados: DadosPortal }) {
  const Tela = TELAS[modelo]
  return <Tela dados={dados} />
}
