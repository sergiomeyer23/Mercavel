// "Preço diferente na loja? Avisar": abre o e-mail já preenchido com o item que a pessoa está vendo.
export default function AvisarErroDoItem({ href, item }: { href: string; item: string }) {
  return (
    <a href={href} className="text-xs text-gray-500 underline hover:text-gray-800">
      Preço diferente na loja? Avisar<span className="sr-only"> sobre {item}</span>
    </a>
  )
}
