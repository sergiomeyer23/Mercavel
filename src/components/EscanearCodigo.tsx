'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate } from '../navegacao'
import LeitorCodigo, { temLeitor } from '../colaboracao/LeitorCodigo'
import { idDoProdutoPorEan } from '../ean'

// o suporte a leitura de código não muda enquanto a página está aberta: nada a assinar
const semAssinatura = () => () => {}

// linhas verticais de um código de barras
function IconeCodigo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <rect x="2" y="5" width="2" height="14" />
      <rect x="6" y="5" width="1" height="14" />
      <rect x="9" y="5" width="3" height="14" />
      <rect x="14" y="5" width="1" height="14" />
      <rect x="17" y="5" width="2" height="14" />
      <rect x="21" y="5" width="1" height="14" />
    </svg>
  )
}

// botão de escanear o código de barras com a câmera: lê o EAN e abre direto a página
// do produto com a comparação de preços. Só aparece onde o navegador tem BarcodeDetector
// (Chrome no Android); sem ele, o botão some e só sobra a busca por nome. A câmera negada
// mostra o aviso do próprio leitor. Nada sai do navegador: a consulta é nos JSONs que o
// site já tem, sem backend e sem login.
export default function EscanearCodigo({ variante = 'padrao' }: { variante?: 'hero' | 'padrao' }) {
  const navigate = useNavigate()
  const [lendo, setLendo] = useState(false)
  const [procurando, setProcurando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  // o suporte só dá pra saber no navegador (o `window` não existe na renderização do
  // servidor): no servidor (e na hidratação) vale "sem suporte" e o botão só aparece depois de montar
  const temSuporte = useSyncExternalStore(semAssinatura, temLeitor, () => false)

  // o navigate muda de identidade a cada render; o ref mantém o buscar (e o leitor)
  // estável pra câmera não reiniciar no meio da leitura
  const navegarRef = useRef(navigate)
  useEffect(() => {
    navegarRef.current = navigate
  })

  const buscar = useCallback(async (codigo: string) => {
    setLendo(false)
    setProcurando(true)
    setAviso(null)
    try {
      const id = await idDoProdutoPorEan(codigo)
      setProcurando(false)
      if (id) return navegarRef.current(`/produto/${id}`)
      setAviso('Esse produto ainda não está na base. Tenta buscar pelo nome.')
    } catch {
      setProcurando(false)
      setAviso('Não deu pra procurar agora. Confira a conexão e tente de novo.')
    }
  }, [])
  const onCodigo = useCallback((codigo: string) => void buscar(codigo), [buscar])

  if (!temSuporte) return null

  const botao =
    variante === 'hero'
      ? 'flex items-center gap-2 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10'
      : 'flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 hover:border-marca-400'
  const textoAviso = variante === 'hero' ? 'text-xs text-amber-300' : 'text-xs text-amber-700'

  return (
    <div className="max-w-xl space-y-2">
      <button
        type="button"
        onClick={() => {
          setAviso(null)
          setLendo((aberto) => !aberto)
        }}
        className={botao}
        aria-label="escanear código de barras"
      >
        <IconeCodigo className="h-5 w-5" />
        {lendo ? 'fechar câmera' : 'escanear código de barras'}
      </button>
      {lendo && <LeitorCodigo onCodigo={onCodigo} />}
      {procurando && <p className={textoAviso}>procurando o produto…</p>}
      {aviso && <p className={textoAviso}>{aviso}</p>}
    </div>
  )
}
