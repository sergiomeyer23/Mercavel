import { expect, test } from 'playwright/test'
import {
  TELA_360,
  TELA_390,
  abrirHome,
  avatarMavi,
  conferirAvatarPresente,
  conferirSemRolagemLateral,
  fotografar,
  lerAvatar,
  linhas,
  listarTextosCortados,
  medirFolgaDoPlaceholder,
  rolarAte,
  secaoDiferencas,
  varrerAvatar,
} from './apoio-home-mobile'

// Evidência visual da home no celular (despacho da home, 02/01/2027), com os dados semeados das figuras.
// Comportamento (adicionar, menu, voltar) fica em home-mobile-interacao.e2e.ts.

const LINHAS_DO_CENARIO = [
  ['Arroz branco 5 kg', '21,90', 'Atacadão', '29,90', 'Muffato', '8,00'],
  ['Café em pó 500 g', '16,90', 'Festval', '24,90', 'Muffato', '8,00'],
  ['Leite integral 1 L', '4,79', 'Atacadão', '6,99', 'Festval', '2,20'],
  ['Óleo de soja 900 ml', '6,49', 'Festval', '8,99', 'Muffato', '2,50'],
]

for (const [tamanho, tela] of [
  ['390x844', TELA_390],
  ['360x740', TELA_360],
] as const) {
  test.describe(tamanho, () => {
    test.use(tela)

    test('primeira tela e diferenças: nada cortado nem rolagem lateral', async ({ page }) => {
      await abrirHome(page)
      await conferirSemRolagemLateral(page)
      expect(await listarTextosCortados(page)).toEqual([])
      for (const texto of [/^Preços de Cascavel/, /^Compare antes de sair/, /^Mesmo produto/]) {
        const linha = page.getByText(texto).locator('visible=true').first()
        expect((await linha.boundingBox())?.height, String(texto)).toBeLessThanOrEqual(20)
      }
      // nome comum de mercado cabe inteiro; truncar é só para o nome longo (cenário próprio)
      const truncados = await page
        .locator('main .truncate')
        .evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent))
      expect(truncados).toEqual([])
      expect(await medirFolgaDoPlaceholder(page)).toBeGreaterThanOrEqual(0)
      await fotografar(page, `01-primeira-tela-${tamanho}`)

      await rolarAte(page, secaoDiferencas(page))
      await fotografar(page, `02-diferencas-cesta-basica-${tamanho}`)
      await conferirAvatarPresente(page)
    })

    test('o avatar da Mavi não cobre nada em nenhuma posição de rolagem', async ({ page }) => {
      // ~50 paradas de rolagem, cada uma com a espera do avatar
      test.setTimeout(60_000)
      await abrirHome(page)
      const varredura = await varrerAvatar(page, 37)
      const { visivelEm, posicoes } = varredura
      test.info().annotations.push({ type: 'avatar', description: `visível em ${visivelEm} de ${posicoes}` })
      expect.soft(varredura.cobertos, 'caixas cobertas').toEqual([])
      expect.soft(varredura.saltos, 'parou longe do canto').toEqual([])
      expect.soft(varredura.sumicos, 'sumiu havendo vão').toEqual([])
      // aparece de verdade: esconder sempre também passaria na linha de cima
      expect(varredura.visivelEm).toBeGreaterThan(varredura.posicoes / 4)
    })
  })
}

test.describe('390x844: telas das figuras', () => {
  test.use(TELA_390)

  test('primeira tela: textos exatos e primeira linha de produto sem rolar', async ({ page }) => {
    await abrirHome(page)
    for (const texto of [
      'Preços de Cascavel · atualizados em 01/01 às 14:32',
      'Compare antes de sair de casa. Grátis, sem cadastro.',
      'Economia média de 16%',
      'em 5.507 produtos de 7 mercados de Cascavel',
    ]) {
      await expect(page.getByText(texto, { exact: true })).toBeInViewport({ ratio: 1 })
    }
    const titulo = page.getByRole('heading', { level: 1 })
    await expect(titulo).toHaveText('Onde está mais barato em Cascavel hoje?')
    // duas linhas de 38px
    expect((await titulo.boundingBox())?.height).toBeLessThanOrEqual(77)
    await expect(avatarMavi(page)).toBeVisible()
    await expect(page.getByPlaceholder('Busque um produto', { exact: true })).toBeVisible()
    await expect(page.getByRole('list', { name: 'Atalhos de busca' }).getByRole('button')).toHaveText([
      'arroz 5kg',
      'leite',
      'café',
      'fralda',
    ])
    await expect(page.getByRole('link', { name: 'Lista com 3 itens pendentes', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Continuar lista com 3 itens pendentes' })).toBeVisible()
    await expect(page.getByTestId('selo-mavi')).toHaveText('3')
    await expect(linhas(page).first().getByText('Arroz branco 5 kg')).toBeInViewport()
  })

  test('sem pendentes: some a linha, o selo e o número', async ({ page }) => {
    await abrirHome(page, 'padrao', { pendentes: 0 })
    await expect(page.getByRole('link', { name: 'Lista sem itens pendentes', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: /Continuar lista/ })).toHaveCount(0)
    await expect(page.getByTestId('selo-mavi')).toHaveCount(0)
    await fotografar(page, '03-primeira-tela-sem-pendentes-390x844')
  })

  test('diferenças: quatro linhas do cenário e o botão cabem numa tela', async ({ page }) => {
    await abrirHome(page)
    await rolarAte(page, secaoDiferencas(page))
    await expect(linhas(page)).toHaveCount(4)
    for (const [i, textos] of LINHAS_DO_CENARIO.entries()) {
      for (const texto of textos) await expect(linhas(page).nth(i)).toContainText(texto)
    }
    await expect(page.getByText('Mesmo produto, mercados diferentes. Coleta de 01/01.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Ver todas as diferenças' })).toBeInViewport({ ratio: 1 })
    const proporcao = await linhas(page)
      .first()
      .getByTestId('barra-proporcao')
      .evaluate((barra) => barra.firstElementChild!.getBoundingClientRect().width / barra.clientWidth)
    expect(proporcao).toBeCloseTo(21.9 / 29.9, 2)
  })

  test('a medição acusa o avatar 4px dentro da pílula, sem tocar nas letras', async ({ page }) => {
    await abrirHome(page)
    await rolarAte(page, secaoDiferencas(page))
    await expect(avatarMavi(page)).toBeVisible()
    expect((await lerAvatar(page)).cobertos).toEqual([])
    const pilula = await linhas(page).nth(1).getByText(/^-R\$/).boundingBox()
    // o defeito da avaliação de 02/01/2027, que a medida pelas letras deixava passar
    await avatarMavi(page).evaluate((avatar: HTMLElement, topoDaPilula) => {
      const topo = topoDaPilula + 4 - avatar.offsetHeight
      avatar.style.transform = `translateY(${topo - avatar.offsetTop}px)`
    }, pilula!.y)
    expect((await lerAvatar(page)).cobertos).toEqual([expect.stringMatching(/^<SPAN> -R\$\s8,00$/)])
  })

  test('trocar a ordem reordena sem tirar a pessoa da seção', async ({ page }) => {
    await abrirHome(page)
    await rolarAte(page, secaoDiferencas(page))
    const antes = await page.evaluate(() => window.scrollY)
    await expect(page.getByRole('radio', { name: 'Cesta básica' })).toBeChecked()

    await page.getByRole('radio', { name: 'Maior diferença' }).check()
    await expect(linhas(page).first()).toContainText('Whisky')
    await fotografar(page, '04-diferencas-maior-diferenca-390x844')
    await conferirAvatarPresente(page)

    await page.getByRole('radio', { name: 'Menor preço' }).check()
    await expect(linhas(page).first()).toContainText('Leite integral 1 L')
    await fotografar(page, '05-diferencas-menor-preco-390x844')
    expect(await page.evaluate(() => window.scrollY)).toBe(antes)
  })

  test('Mavi, Como funciona e confiança', async ({ page }) => {
    await abrirHome(page)
    const card = page.getByRole('heading', { name: 'Bora montar sua lista?' })
    await rolarAte(page, card)
    await page.evaluate(() => window.scrollBy({ top: -40, behavior: 'instant' }))
    await expect(avatarMavi(page)).toBeHidden()
    await expect(
      page.getByText('A Mavi monta pela conversa. Depois você compara nos mercados.'),
    ).toBeVisible()
    for (const texto of ['5.507', '7', '01/01']) {
      await expect(page.getByTestId('linha-de-prova').getByText(texto, { exact: true })).toBeVisible()
    }
    const enviar = page.getByRole('link', { name: 'Enviar um preço' }).locator('visible=true')
    await expect(enviar).toHaveAttribute('href', '/contribuir')
    await fotografar(page, '06-mavi-como-funciona-confianca-390x844')
  })
})

test.describe('390x844: estados', () => {
  test.use(TELA_390)

  test('carregando: esqueleto ocupa o mesmo lugar, sem número provisório', async ({ page }) => {
    await abrirHome(page)
    const alturaPronta = (await secaoDiferencas(page).boundingBox())?.height ?? 0
    await page.goto('/?cenario=carregando')
    await expect(page.getByTestId('esqueleto-diferencas')).toBeVisible()
    await expect(page.getByText(/Economia média/).locator('visible=true')).toHaveCount(0)
    const alturaEsqueleto = (await secaoDiferencas(page).boundingBox())?.height ?? 0
    expect(Math.abs(alturaEsqueleto - alturaPronta)).toBeLessThanOrEqual(4)
    await fotografar(page, '07-carregando-primeira-tela-390x844')
    await rolarAte(page, secaoDiferencas(page))
    await fotografar(page, '08-carregando-diferencas-390x844')
  })

  test('erro: mensagem curta na seção; busca e lista seguem de pé', async ({ page }) => {
    await abrirHome(page, 'erro')
    await expect(page.getByText('Não deu para carregar as diferenças.')).toBeVisible()
    await expect(page.getByPlaceholder('Busque um produto')).toBeEnabled()
    await expect(page.getByRole('link', { name: 'Continuar lista com 3 itens pendentes' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeEnabled()
    await rolarAte(page, secaoDiferencas(page))
    await fotografar(page, '09-diferencas-erro-390x844')
  })

  test('sem diferenças: mensagem curta, nenhum produto', async ({ page }) => {
    await abrirHome(page, 'vazio')
    await expect(linhas(page)).toHaveCount(0)
    await expect(page.getByText('Não há diferença de preço para mostrar agora.')).toBeVisible()
    await rolarAte(page, secaoDiferencas(page))
    await fotografar(page, '10-sem-diferencas-390x844')
  })

  test('coleta velha: data real no topo, no subtítulo e junto do preço', async ({ page }) => {
    await abrirHome(page, 'coleta-velha')
    await expect(page.getByText('atualizados em 20/12 às 14:32')).toBeVisible()
    await expect(page.getByText(/Coleta de 20\/12\./)).toBeVisible()
    await expect(linhas(page).first().getByText('· 20/12')).toHaveCount(2)
    await conferirSemRolagemLateral(page)
    await fotografar(page, '11-coleta-velha-primeira-tela-390x844')
    await rolarAte(page, secaoDiferencas(page))
    await fotografar(page, '12-coleta-velha-diferencas-390x844')
  })

  test('preço herdado de outro dia leva a própria data, só ele', async ({ page }) => {
    await abrirHome(page, 'preco-herdado')
    await expect(secaoDiferencas(page).getByText(/^· \d\d\/\d\d$/)).toHaveText(['· 30/12'])
    await rolarAte(page, secaoDiferencas(page))
    await fotografar(page, '13-preco-herdado-390x844')
    await conferirAvatarPresente(page)
  })

  for (const [tamanho, tela] of [
    ['390x844', TELA_390],
    ['360x740', TELA_360],
  ] as const) {
    test(`nome longo em ${tamanho}: duas linhas, mercado trunca, preço e botões inteiros`, async ({
      page,
    }) => {
      await page.setViewportSize(tela.viewport)
      await abrirHome(page, 'nome-longo')
      const linha = linhas(page).first()
      await expect(linha.getByText('R$ 1.021,90')).toBeVisible()
      const nome = linha.getByRole('link')
      expect((await nome.boundingBox())?.height).toBeLessThanOrEqual(41)
      for (const preco of await linha.locator('.tabular-nums').all()) {
        expect(
          await preco.evaluate((el) => el.scrollWidth <= el.clientWidth + 1 || el.clientWidth === 0),
        ).toBe(true)
      }
      await conferirSemRolagemLateral(page)
      await rolarAte(page, secaoDiferencas(page))
      await expect(linha.getByRole('button')).toBeInViewport({ ratio: 1 })
      await fotografar(page, `14-nome-longo-${tamanho}`)
      await conferirAvatarPresente(page)
    })
  }
})

test.describe('1440x900', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('desktop segue com as seções antigas, sem os blocos do celular', async ({ page }) => {
    await abrirHome(page)
    await expect(secaoDiferencas(page)).toBeHidden()
    await expect(page.getByRole('button', { name: 'Abrir menu' })).toBeHidden()
    await expect(page.getByRole('heading', { name: 'Como funciona' }).locator('visible=true')).toHaveCount(1)
    await expect(page.getByRole('link', { name: 'Continuar lista: 3 pendentes', exact: true })).toBeVisible()
    await conferirSemRolagemLateral(page)
    await fotografar(page, '20-desktop-1440x900')
  })
})
