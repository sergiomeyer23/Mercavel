'use client'

import { LINK_AVISAR_ERRO } from '../../../contato'
import type { ListaSalva } from '../../../gondola/tipos'
import type { BackupDaLista } from '../../../gondola/use-backup-lista'
import { LINKS_DO_SITE } from '../../../links-do-site'
import { Link } from '../../../navegacao'
import PainelLinkBackup from '../PainelLinkBackup'
import { Folha, LINHA_DA_FOLHA, OpcaoDaFolha } from './Folha'
import { FolhaTrocarLista } from './FolhaTrocarLista'

export type NomeDaFolha = 'acoes' | 'trocar' | 'compartilhar' | 'backup' | 'menu' | 'excluir'

export interface PropsDasFolhas {
  aberta: NomeDaFolha
  listas: readonly ListaSalva[]
  lista: ListaSalva
  totalHistorico: number
  apenasPendentes: boolean
  ordemDeAdicao: boolean
  backup: BackupDaLista
  urlWhatsapp: string
  aoFechar: () => void
  aoAbrir: (folha: NomeDaFolha) => void
  aoAlternarPendentes: () => void
  aoAlternarOrdem: () => void
  aoAbrirHistorico: () => void
  aoFecharCompra: () => void
  aoCopiar: () => void
  aoExcluir: () => void
  aoSelecionarLista: (id: string) => void
  aoCriarLista: (nome: string) => boolean
}

export function FolhasDaLista(props: PropsDasFolhas) {
  const { aberta, aoFechar, lista } = props
  if (aberta === 'acoes') return <FolhaDeAcoes {...props} />
  if (aberta === 'trocar') return <FolhaTrocarLista {...props} />
  if (aberta === 'compartilhar') return <FolhaDeCompartilhar {...props} />
  if (aberta === 'menu') return <FolhaDoMenu aoFechar={aoFechar} />
  if (aberta === 'excluir') return <FolhaDeExcluir {...props} />
  const { backupGerado } = props.backup
  return (
    <Folha titulo="Backup desta lista" aoFechar={aoFechar}>
      {backupGerado?.listaId === lista.id && (
        <PainelLinkBackup backup={backupGerado} acoes={{ ...props.backup, fecharBackup: aoFechar }} />
      )}
    </Folha>
  )
}

function FolhaDeAcoes(props: PropsDasFolhas) {
  const { lista, listas, backup, aoFechar, aoAbrir } = props
  const vazia = lista.itens.length === 0
  return (
    <Folha titulo="Ações da lista" aoFechar={aoFechar}>
      <OpcaoDaFolha detalhe={props.totalHistorico} aoTocar={props.aoAbrirHistorico}>
        Histórico salvo
      </OpcaoDaFolha>
      <OpcaoDaFolha ligado={props.apenasPendentes} aoTocar={props.aoAlternarPendentes}>
        Apenas pendentes
      </OpcaoDaFolha>
      <OpcaoDaFolha ligado={props.ordemDeAdicao} aoTocar={props.aoAlternarOrdem}>
        Ordem de adição
      </OpcaoDaFolha>
      <OpcaoDaFolha desabilitado={vazia} aoTocar={props.aoFecharCompra}>
        Fechar compra e conferir no caixa
      </OpcaoDaFolha>
      <OpcaoDaFolha desabilitado={vazia} aoTocar={() => backup.gerarBackup() && aoAbrir('backup')}>
        Backup desta lista
      </OpcaoDaFolha>
      <OpcaoDaFolha desabilitado={vazia} aoTocar={props.aoCopiar}>
        Copiar lista
      </OpcaoDaFolha>
      {listas.length > 1 && (
        <OpcaoDaFolha perigo aoTocar={() => aoAbrir('excluir')}>
          Excluir lista
        </OpcaoDaFolha>
      )}
      <OpcaoDaFolha aoTocar={() => aoAbrir('menu')}>Menu do site</OpcaoDaFolha>
    </Folha>
  )
}

function FolhaDeCompartilhar(props: PropsDasFolhas) {
  const { lista, backup, aoFechar, aoAbrir } = props
  const vazia = lista.itens.length === 0
  return (
    <Folha titulo="Compartilhar lista" aoFechar={aoFechar}>
      {vazia && <p className="pb-2 text-sm text-mavi-apoio">Adicione um item para compartilhar a lista.</p>}
      <OpcaoDaFolha desabilitado={vazia} aoTocar={props.aoCopiar}>
        Copiar lista
      </OpcaoDaFolha>
      <OpcaoDaFolha desabilitado={vazia} aoTocar={() => backup.gerarBackup() && aoAbrir('backup')}>
        Backup desta lista
      </OpcaoDaFolha>
      {!vazia && (
        <a
          href={props.urlWhatsapp}
          target="_blank"
          rel="noopener noreferrer"
          onClick={aoFechar}
          className={`${LINHA_DA_FOLHA} text-mavi-texto`}
        >
          WhatsApp
        </a>
      )}
    </Folha>
  )
}

const LINKS_INSTITUCIONAIS = [
  { to: '/privacidade', texto: 'Privacidade' },
  { to: '/creditos', texto: 'Créditos das imagens' },
]

function FolhaDoMenu({ aoFechar }: { aoFechar: () => void }) {
  return (
    <Folha titulo="Menu do site" aoFechar={aoFechar}>
      <nav aria-label="Menu do site">
        {[...LINKS_DO_SITE, ...LINKS_INSTITUCIONAIS].map((link) => (
          <Link key={link.to} to={link.to} onClick={aoFechar} className={`${LINHA_DA_FOLHA} text-mavi-texto`}>
            {link.texto}
          </Link>
        ))}
        <a href={LINK_AVISAR_ERRO} className={`${LINHA_DA_FOLHA} text-mavi-texto`}>
          Avisar um erro
        </a>
      </nav>
    </Folha>
  )
}

function FolhaDeExcluir({ lista, aoFechar, aoExcluir }: PropsDasFolhas) {
  const total = lista.itens.length
  return (
    <Folha titulo={`Excluir "${lista.nome}"?`} aoFechar={aoFechar}>
      <p className="pb-4 pt-1 text-base text-mavi-apoio">
        {total === 1 ? 'O item dela será apagado' : `Os ${total} itens dela serão apagados`} deste aparelho.
        As outras listas ficam como estão.
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={aoFechar}
          className="min-h-[48px] flex-1 rounded-xl border border-mavi-borda text-base font-semibold text-mavi-texto"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={aoExcluir}
          className="min-h-[48px] flex-1 rounded-xl bg-[#C62828] text-base font-bold text-white"
        >
          Excluir lista
        </button>
      </div>
    </Folha>
  )
}
