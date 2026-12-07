// Botão "compartilhar no WhatsApp" dos cards de produto, combustível e remédio.
// O link vem pronto de src/compartilhar.ts; abre o WhatsApp (app no celular, site no computador).
const COR = {
  marca: 'border-marca-300 text-marca-700 hover:border-marca-400 hover:bg-marca-50',
  bomba: 'border-bomba-300 text-bomba-700 hover:border-bomba-400 hover:bg-bomba-50',
  farma: 'border-farma-300 text-farma-700 hover:border-farma-400 hover:bg-farma-50',
}

export default function CompartilharAchado({ href, cor, nome }: { href: string; cor: keyof typeof COR; nome: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center rounded-lg border bg-white px-3 py-1.5 text-xs font-semibold transition ${COR[cor]}`}
    >
      Compartilhar no WhatsApp<span className="sr-only"> — {nome} (abre em outra aba)</span>
    </a>
  )
}
