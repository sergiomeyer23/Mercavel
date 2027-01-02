import { Link } from '../../navegacao'
import { IconeEscudo } from './Icones'

const PASSOS = [
  { titulo: 'Busque ou monte a lista', apoio: 'Um produto ou a compra inteira.' },
  { titulo: 'Compare nos mercados', apoio: 'O mesmo produto, lado a lado.' },
  { titulo: 'Compre onde sai mais barato', apoio: 'Sem cadastro e sem pagar nada.' },
]

/** Três passos numa lista só (Figura 3). */
export function ComoFuncionaMovel() {
  return (
    <section aria-labelledby="como-funciona-celular-titulo" className="pt-6">
      <h2
        id="como-funciona-celular-titulo"
        className="text-[26px] font-extrabold leading-[30px] tracking-tight text-mavi-texto"
      >
        Como funciona
      </h2>
      <ol className="mt-3 divide-y divide-mavi-borda rounded-[18px] border border-mavi-borda bg-white">
        {PASSOS.map((passo, indice) => (
          <li key={passo.titulo} className="flex gap-3 px-4 py-3">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mavi-claro text-base font-bold text-mavi-escuro"
            >
              {indice + 1}
            </span>
            <div className="min-w-0">
              <h3 className="text-base font-bold leading-5 text-mavi-texto">{passo.titulo}</h3>
              <p className="mt-0.5 text-sm leading-5 text-mavi-apoio">{passo.apoio}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** Bloco curto de confiança com "Enviar um preço" (Figura 3). */
export function OrigemDosPrecosMovel() {
  return (
    <section
      aria-labelledby="origem-precos-celular-titulo"
      className="mb-6 mt-5 rounded-[18px] border border-mavi-borda bg-white p-4"
    >
      <div className="flex gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mavi-claro text-mavi-escuro">
          <IconeEscudo className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 id="origem-precos-celular-titulo" className="text-lg font-bold leading-6 text-mavi-texto">
            De onde vêm os preços
          </h2>
          <p className="mt-1 text-sm leading-5 text-mavi-apoio">
            Das lojas online dos mercados, atualizados todo dia. Preço velho aparece com a data velha, sem
            disfarce.
          </p>
        </div>
      </div>
      <Link
        to="/contribuir"
        className="mt-3 inline-flex h-11 items-center rounded-full border border-slate-300 bg-white px-4 text-[15px] font-semibold text-mavi-texto hover:bg-mavi-fundo"
      >
        Enviar um preço
      </Link>
    </section>
  )
}
