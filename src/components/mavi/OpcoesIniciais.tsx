import { IconeAvancar, IconeLista, IconeMais } from '../portal/Icones'
import { SUGESTAO_LISTA_VAZIA } from './textos-painel'

const OPCAO = 'flex h-14 w-full items-center gap-3 rounded-2xl px-4 text-base font-semibold disabled:opacity-60'
const CHIP =
  'h-11 whitespace-nowrap rounded-full border border-mavi-primario bg-white px-4 text-[15px] font-medium text-mavi-escuro hover:bg-mavi-suave'

interface PropsOpcoesIniciais {
  temPendentes: boolean
  carregando: boolean
  aoContinuar: () => void
  aoComecarDoZero: () => void
  aoSugerir: (texto: string) => void
  aoFocarCampo: () => void
}

export function OpcoesIniciais({
  temPendentes,
  carregando,
  aoContinuar,
  aoComecarDoZero,
  aoSugerir,
  aoFocarCampo,
}: PropsOpcoesIniciais) {
  if (!temPendentes) {
    return (
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => aoSugerir(SUGESTAO_LISTA_VAZIA)} className={CHIP}>
          {SUGESTAO_LISTA_VAZIA}
        </button>
        <button type="button" onClick={aoFocarCampo} className={CHIP}>
          Colar minha lista
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={aoContinuar}
        className={`${OPCAO} bg-mavi-primario text-white hover:brightness-95`}
      >
        <IconeLista className="h-6 w-6 shrink-0" />
        <span className="flex-1 text-left">Continuar minha lista</span>
        <IconeAvancar className="h-5 w-5 shrink-0" />
      </button>
      <button
        type="button"
        disabled={carregando}
        onClick={aoComecarDoZero}
        className={`${OPCAO} border border-mavi-primario bg-white text-mavi-escuro hover:bg-mavi-suave`}
      >
        <IconeMais className="h-6 w-6 shrink-0" />
        <span className="flex-1 text-left">Começar do zero</span>
        <IconeAvancar className="h-5 w-5 shrink-0" />
      </button>
    </div>
  )
}
