import type { Metadata } from 'next'
import Link from 'next/link'
import { EMAIL_CONTATO, LINK_AVISAR_ERRO } from '../../contato'

export const metadata: Metadata = {
  title: 'Privacidade - Mercavel',
  description: 'Quais dados o Mercavel usa, para quê, por quanto tempo e como pedir a exclusão (LGPD).',
  alternates: { canonical: '/privacidade' },
}

export default function Pagina() {
  return (
    <article className="mx-auto max-w-2xl space-y-6 text-sm leading-relaxed text-gray-700">
      <header>
        <h1 className="text-2xl font-extrabold text-gray-900">Privacidade</h1>
        <p className="mt-1 text-xs text-gray-500">Atualizada em 7 de dezembro de 2026.</p>
      </header>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-gray-900">Em resumo</h2>
        <p>
          Para consultar preços você não precisa se cadastrar, e o Mercavel não pede nome, e-mail, telefone nem CPF. Só
          guardamos dados se você enviar o preço de uma etiqueta pela tela{' '}
          <Link href="/contribuir" className="font-semibold text-marca-700 underline">Contribuir</Link>. O Mercavel não
          tem anúncios e não vende dados.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-gray-900">Quem é o responsável</h2>
        <p>
          O Mercavel é um projeto pessoal, gratuito, mantido por Sérgio Meyer, de Cascavel (PR). Para falar sobre os seus
          dados ou avisar um erro, escreva para{' '}
          <a href={LINK_AVISAR_ERRO} className="font-semibold text-marca-700 underline">
            {EMAIL_CONTATO}
          </a>
          .
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-gray-900">Quando você só navega</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Cesta, preços que você acompanha e preferências</strong> ficam no seu próprio navegador
            (armazenamento local) e não são enviados a nós.
          </li>
          <li>
            <strong>Lista de remédios (Meu remédio todo mês):</strong> também fica só no seu navegador. Para mostrar os
            preços, o site baixa blocos com centenas de produtos e procura os seus dentro do aparelho. O que você digita
            na busca passa pelo servidor, como em qualquer busca do site. Você pode apagar a lista na própria página.
          </li>
          <li>
            <strong>Medição de visitas:</strong> usamos o Vercel Web Analytics, que conta páginas vistas, origem da visita,
            tipo de aparelho e país, sem cookies e sem seguir você entre sites. Não usamos esses dados para identificar
            ninguém.
          </li>
          <li>
            <strong>Hospedagem:</strong> o site roda na Vercel, que registra o endereço IP das requisições por segurança e
            funcionamento.
          </li>
          <li>
            <strong>Fonte de letras:</strong> o navegador baixa a fonte Inter do Google Fonts, o que expõe o seu IP ao
            Google.
          </li>
          <li>
            <strong>Ao enviar um código de barras</strong> para achar um produto, o navegador consulta o Open Food Facts
            diretamente, e o IP chega a esse serviço.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-gray-900">Quando você envia um preço (Contribuir)</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Login anônimo:</strong> criamos uma identificação sem nome e sem e-mail para ligar os envios ao seu
            aparelho. Se você limpar os dados do navegador, perde o acesso a eles.
          </li>
          <li>
            <strong>Foto da etiqueta:</strong> fica em armazenamento privado. Só você a vê, em &quot;Meus envios&quot;, por
            um link temporário de 1 hora, e o responsável pela revisão a vê quando a análise manual é necessária. Ela
            nunca aparece nas páginas públicas. Tire a foto só da etiqueta, sem pessoas.
          </li>
          <li>
            <strong>Localização:</strong> o aparelho pergunta se você autoriza. Usamos a posição só para conferir se a foto
            foi tirada em Cascavel e guardamos apenas &quot;sim&quot; ou &quot;não&quot;, nunca as coordenadas.
          </li>
          <li>
            <strong>Nota fiscal (opcional):</strong> da chave de 44 dígitos guardamos só o CNPJ do mercado e o mês. CPF,
            itens da compra e o link do QR code não são guardados.
          </li>
          <li>
            <strong>O que fica público:</strong> apenas o preço confirmado de um produto num mercado, sem foto, sem
            usuário e sem localização. Os envios têm limite de 30 por dia para evitar abuso.
          </li>
        </ul>
        <p>
          A base legal é o seu consentimento ao enviar e o nosso interesse legítimo em evitar fraude (LGPD, art. 7º, I e
          IX). Os dados são usados só para validar e publicar preços.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-gray-900">Seus direitos</h2>
        <p>
          Pela LGPD você pode pedir acesso, correção, exclusão dos seus envios e informações sobre o tratamento. Peça por
          e-mail, informando a data aproximada e o produto do envio, para que possamos localizá-lo sem precisar de
          outros dados seus. Os preços já confirmados e publicados não identificam você.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-gray-900">De onde vêm os preços</h2>
        <p>
          Os supermercados vêm dos sites dos próprios mercados, coletados todos os dias; os combustíveis, da pesquisa
          semanal da ANP; os remédios, dos sites das farmácias. São preços de e-commerce ou de pesquisa: o valor na loja
          pode ser diferente. O Mercavel não tem relação com os mercados, postos, farmácias ou órgãos citados.
        </p>
      </section>

      <p className="text-xs text-gray-500">
        Este texto descreve como o site funciona hoje e será atualizado quando isso mudar.
      </p>
    </article>
  )
}
