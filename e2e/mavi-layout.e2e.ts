import { join } from 'node:path'
import { expect, test } from 'playwright/test'
import type { Locator, Page } from 'playwright/test'

// Evidência visual do layout aprovado da Mavi (despacho de 01/01/2027): lista semeada, backend da
// conversa simulado e animação congelada. O backend real é coberto por mavi.e2e.ts.
// Destino das imagens: MAVI_SCREENSHOTS_DIR (padrão test-results/mavi-layout).
//
// REVOGAÇÃO PARCIAL decidida pelo Sérgio em 02/01/2027 (despacho da home, trava T4=B): só em "/" e só
// abaixo de 768px, a pílula "Mavi / montar lista" dá lugar ao avatar redondo com o selo, que some com o
// card da Mavi à vista. Mudaram por isso só as medidas da pílula e o recolher na home; a pílula segue
// conferida em outra rota. Os nomes da lista na home são os do mesmo despacho.
const PASTA = process.env.MAVI_SCREENSHOTS_DIR ?? join('test-results', 'mavi-layout')

interface ItemSemeado {
  linhaId: string
  rotulo: string
  quantidade: number
}

const DOIS_PENDENTES: ItemSemeado[] = [
  { linhaId: 'arroz', rotulo: 'Arroz 5 kg', quantidade: 1 },
  { linhaId: 'feijao', rotulo: 'Feijão carioca 1 kg', quantidade: 1 },
]
const ADICIONADOS: ItemSemeado[] = [
  { linhaId: 'leite', rotulo: 'Leite', quantidade: 2 },
  { linhaId: 'cafe', rotulo: 'Café 500 g', quantidade: 1 },
]
const PEDIDO = 'adiciona 2 leites e café 500g'

function criarLinha({ linhaId, rotulo, quantidade }: ItemSemeado) {
  return {
    pedido: {
      linhaId,
      textoOriginal: rotulo,
      termo: rotulo,
      quantidadeCompra: quantidade,
      unidadeCompra: 'un',
      marca: null,
      tamanhoEmbalagem: null,
      restricoes: [],
      origem: 'manual',
    },
    estado: { tipo: 'resolvido', produtoId: `teste-${linhaId}`, generico: true, padraoEscolhido: false },
  }
}
type Linha = ReturnType<typeof criarLinha>

interface EstadoSimulado {
  versao: 1
  revisao: number
  versaoBase: null
  linhas: Linha[]
  preferencias: { mercadosClube: string[] }
  atualizadoEm: string
}

function criarEstado(linhas: Linha[]): EstadoSimulado {
  return {
    versao: 1,
    revisao: 1,
    versaoBase: null,
    linhas,
    preferencias: { mercadosClube: [] },
    atualizadoEm: '2027-01-01T12:00:00.000Z',
  }
}

interface PedidoSimulado {
  idMensagem: string
  acao: string
  estado: EstadoSimulado
  operacao?: { tipo: string; linhaId?: string; quantidade?: number }
}

function aplicarPedido({ acao, estado, operacao }: PedidoSimulado): Linha[] {
  if (acao === 'mensagem') return [...estado.linhas, ...ADICIONADOS.map(criarLinha)]
  if (operacao?.tipo === 'limpar') return []
  if (operacao?.tipo === 'remover') return estado.linhas.filter((l) => l.pedido.linhaId !== operacao.linhaId)
  if (operacao?.tipo === 'mudar_quantidade') {
    return estado.linhas.map((l) =>
      l.pedido.linhaId === operacao.linhaId
        ? { ...l, pedido: { ...l.pedido, quantidadeCompra: operacao.quantidade ?? 1 } }
        : l,
    )
  }
  return estado.linhas
}

async function prepararCenario(page: Page, itens: ItemSemeado[]): Promise<void> {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/mavi/conversa', async (rota) => {
    const pedido = rota.request().postDataJSON() as PedidoSimulado
    const linhas = aplicarPedido(pedido)
    const cards = [
      {
        tipo: 'lista',
        linhas: linhas.map((l) => ({
          linhaId: l.pedido.linhaId,
          textoOriginal: l.pedido.textoOriginal,
          rotulo: l.pedido.termo,
          quantidadeCompra: l.pedido.quantidadeCompra,
          unidadeCompra: 'un',
          estado: 'resolvido',
          produtoId: l.estado.produtoId,
          padraoEscolhido: false,
          opcoes: [],
          menorOferta: null,
          ofertasPorKg: [],
          entraNoTotal: true,
          motivoForaDoTotal: null,
        })),
      },
    ]
    await rota.fulfill({
      json: {
        versao: 1,
        idMensagem: pedido.idMensagem,
        estado: criarEstado(linhas),
        itensNaoEncontrados: [],
        texto: pedido.acao === 'mensagem' ? 'Pronto, sua lista ficou assim:' : '',
        cards: linhas.length > 0 ? cards : [],
        modo: 'deterministico',
        expressao: 'lista-montada',
        versaoBase: 'teste',
        avisos: [],
      },
    })
  })
  if (itens.length === 0) return
  const quando = '2027-01-01T12:00:00.000Z'
  const listas = {
    schemaVersion: 2,
    dados: {
      listaAtivaId: 'lista-mavi',
      listas: [
        {
          id: 'lista-mavi',
          nome: 'Lista da Mavi',
          criadaEm: quando,
          atualizadaEm: quando,
          itens: itens.map((item) => ({
            id: `mavi-${item.linhaId}`,
            nome: item.rotulo,
            quantidade: item.quantidade,
            unidade: 'un',
            setor: 'mercearia',
            pego: false,
            precoGondola: null,
            modoPreco: 'unitario',
          })),
        },
      ],
    },
  }
  // Semeia uma vez só: o recarregar do teste precisa achar o que o site gravou.
  await page.addInitScript(
    ([textoListas, textoEstado]) => {
      if (localStorage.getItem('teste-semeado')) return
      localStorage.setItem('teste-semeado', 'sim')
      localStorage.setItem('mercavel:listas-genericas:v2', textoListas)
      localStorage.setItem('mavi-estado-v1', textoEstado)
    },
    [JSON.stringify(listas), JSON.stringify(criarEstado(itens.map(criarLinha)))],
  )
}

const flutuante = (page: Page): Locator =>
  page.getByRole('button', { name: 'Abrir a Mavi para montar lista', exact: true })
const dialogo = (page: Page): Locator => page.getByRole('dialog')
const comparar = (page: Page): Locator =>
  dialogo(page).getByRole('button', { name: 'Comparar preços', exact: true })

async function fotografar(page: Page, nome: string): Promise<void> {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForLoadState('networkidle')
  await page.screenshot({ path: join(PASTA, `${nome}.png`), animations: 'disabled', caret: 'hide' })
}

async function conferirSemRolagemLateral(page: Page): Promise<void> {
  const [conteudo, janela] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    window.innerWidth,
  ])
  expect(conteudo).toBeLessThanOrEqual(janela)
}

/** E05: trechos de texto, botões e campos da página que ficam atrás da pílula ou do selo dela. */
async function listarCobertosPelaPilula(page: Page): Promise<string[]> {
  return flutuante(page).evaluate((pilula) => {
    const areas = [pilula, ...pilula.querySelectorAll('[data-testid="selo-mavi"]')].map((el) =>
      el.getBoundingClientRect(),
    )
    const cobre = (r: DOMRect): boolean =>
      r.width > 0 &&
      r.height > 0 &&
      areas.some((a) => r.left < a.right && r.right > a.left && r.top < a.bottom && r.bottom > a.top)
    const cobertos: string[] = []
    const textos = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (textos.nextNode()) {
      const no = textos.currentNode
      if (!no.textContent?.trim() || pilula.contains(no)) continue
      const trecho = document.createRange()
      trecho.selectNodeContents(no)
      if (Array.from(trecho.getClientRects()).some(cobre)) cobertos.push(no.textContent.trim())
    }
    for (const controle of Array.from(document.querySelectorAll('a, button, input'))) {
      if (pilula.contains(controle) || !Array.from(controle.getClientRects()).some(cobre)) continue
      cobertos.push(`<${controle.tagName.toLowerCase()}> ${controle.textContent?.trim()}`)
    }
    return cobertos
  })
}

async function conferirContadorNaHome(page: Page, n: number): Promise<void> {
  await expect(
    page.locator('header').getByRole('link', { name: `Lista com ${n} itens pendentes`, exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('link', { name: `Continuar lista com ${n} itens pendentes`, exact: true }),
  ).toBeVisible()
  await expect(page.getByTestId('selo-mavi')).toHaveText(String(n))
}

/** Exceção de 02/01/2027: na home o avatar só aparece onde não cobre nada; procura a partir de `inicio`. */
async function rolarAteOAvatarAparecer(page: Page, inicio: number): Promise<void> {
  for (let y = inicio; y < inicio + 400; y += 20) {
    await page.evaluate((topo) => window.scrollTo(0, topo), y)
    await page.waitForTimeout(260)
    if (await flutuante(page).isVisible()) return
  }
  throw new Error(`recebeu avatar escondido em toda rolagem de ${inicio} a ${inicio + 400}, esperava vê-lo`)
}

async function abrirComQuatroItens(page: Page): Promise<void> {
  await flutuante(page).click()
  await dialogo(page).getByLabel('Sua lista ou pergunta para a Mavi').fill(PEDIDO)
  await dialogo(page).getByRole('button', { name: 'Enviar mensagem', exact: true }).click()
  await expect(
    dialogo(page).getByRole('heading', { name: 'Sua lista · 4 itens', exact: true }),
  ).toBeVisible()
  await expect(dialogo(page).getByText('Pronto, sua lista ficou assim:', { exact: true })).toBeVisible()
}

test.describe('390×844', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('estados 01 a 04: contador igual em todo lugar', async ({ page }) => {
    await prepararCenario(page, DOIS_PENDENTES)
    await page.goto('/')
    await conferirContadorNaHome(page, 2)
    await expect(page.getByPlaceholder('Busque um produto', { exact: true })).toBeVisible()
    const avatar = await flutuante(page).boundingBox()
    expect(avatar?.height).toBe(48)
    expect(avatar?.width).toBe(48)
    await conferirSemRolagemLateral(page)
    await fotografar(page, 'estado01-390x844')
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
    expect(await listarCobertosPelaPilula(page)).toEqual([])

    await flutuante(page).click()
    await expect(
      dialogo(page).getByText('Oi! Você tem 2 itens pendentes. Quer continuar essa lista ou começar outra?', {
        exact: true,
      }),
    ).toBeVisible()
    await expect(dialogo(page).getByRole('link', { name: 'Lista · 2', exact: true })).toBeVisible()
    await expect(dialogo(page).getByRole('button', { name: 'Começar do zero' })).toBeEnabled()
    await expect(page).toHaveURL(/:\d+\/$/)
    expect((await dialogo(page).boundingBox())?.height).toBeCloseTo(844 * 0.88, 0)
    await fotografar(page, 'estado02-390x844')

    await abrirPedidoNoPainelAberto(page)
    await expect(dialogo(page).getByRole('link', { name: 'Lista · 4', exact: true })).toBeVisible()
    await expect(comparar(page)).toBeInViewport({ ratio: 1 })
    expect((await dialogo(page).boundingBox())?.height).toBeCloseTo(844 * 0.92, 0)
    await conferirSemRolagemLateral(page)
    await fotografar(page, 'estado03-390x844')

    await dialogo(page).getByRole('button', { name: 'Fechar a Mavi', exact: true }).click()
    const aviso = page.getByRole('status').filter({ hasText: 'Lista salva' })
    await expect(aviso.getByText('Lista salva · 4 itens', { exact: true })).toBeVisible()
    await conferirContadorNaHome(page, 4)
    await expect(flutuante(page)).toBeFocused()
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
    await fotografar(page, 'estado04-390x844')

    await expect(aviso).toHaveCount(0, { timeout: 7000 })
    await page.reload()
    await conferirContadorNaHome(page, 4)
  })

  async function abrirPedidoNoPainelAberto(page: Page): Promise<void> {
    await dialogo(page).getByLabel('Sua lista ou pergunta para a Mavi').fill(PEDIDO)
    await dialogo(page).getByRole('button', { name: 'Enviar mensagem', exact: true }).click()
    await expect(
      dialogo(page).getByRole('heading', { name: 'Sua lista · 4 itens', exact: true }),
    ).toBeVisible()
  }

  test('a ação Comparar do aviso leva à comparação da lista', async ({ page }) => {
    await prepararCenario(page, DOIS_PENDENTES)
    await page.goto('/')
    await abrirComQuatroItens(page)
    await page.keyboard.press('Escape')
    await page.getByRole('status').getByRole('link', { name: 'Comparar', exact: true }).click()
    await expect(page).toHaveURL(/\/lista\?aba=comparar/)
  })

  test('fechar pelo X, pelo fundo ou arrastando mantém a rolagem; sem mudança não há aviso', async ({
    page,
  }) => {
    await prepararCenario(page, DOIS_PENDENTES)
    await page.goto('/')
    await rolarAteOAvatarAparecer(page, 200)
    const antes = await page.evaluate(() => window.scrollY)
    const jeitosDeFechar = [
      () => dialogo(page).getByRole('button', { name: 'Fechar a Mavi', exact: true }).click(),
      () => page.getByTestId('fundo-mavi').click({ position: { x: 20, y: 20 } }),
      async () => {
        await page.mouse.move(195, 844 * 0.12 + 8)
        await page.mouse.down()
        await page.mouse.move(195, 420, { steps: 6 })
        await page.mouse.up()
      },
    ]
    for (const fechar of jeitosDeFechar) {
      await flutuante(page).click()
      await expect(dialogo(page).getByRole('button', { name: 'Continuar minha lista' })).toBeVisible()
      await fechar()
      await expect(dialogo(page)).toBeHidden()
      expect(Math.abs((await page.evaluate(() => window.scrollY)) - antes)).toBeLessThanOrEqual(2)
    }
    await expect(page.getByText(/Lista salva/)).toHaveCount(0)
  })

  test('fora da home a pílula continua inteira e recolhe ao rolar', async ({ page }) => {
    await prepararCenario(page, DOIS_PENDENTES)
    await page.goto('/supermercados')
    await expect(flutuante(page)).toHaveAttribute('data-recolhido', 'false')
    const pilula = await flutuante(page).boundingBox()
    expect(pilula?.height).toBe(64)
    expect(pilula?.width).toBeGreaterThanOrEqual(156)
    await expect(page.getByTestId('selo-mavi')).toHaveText('2')
    await page.evaluate(() => window.scrollTo(0, 120))
    await expect(flutuante(page)).toHaveAttribute('data-recolhido', 'true')
    expect((await flutuante(page).boundingBox())?.width).toBe(56)
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(flutuante(page)).toHaveAttribute('data-recolhido', 'false')
  })

  test('na home o avatar some com o card da Mavi à vista e volta quando ele sai', async ({ page }) => {
    await prepararCenario(page, DOIS_PENDENTES)
    await page.goto('/')
    await expect(flutuante(page)).toBeVisible()
    await page.getByRole('heading', { name: 'Bora montar sua lista?' }).scrollIntoViewIfNeeded()
    await page.waitForTimeout(900)
    await expect(flutuante(page)).toBeHidden()
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect(flutuante(page)).toBeVisible()
  })

  test('10 itens: Comparar preços fixo acima do campo, também com o teclado aberto', async ({ page }) => {
    const dez = Array.from({ length: 10 }, (_, i) => ({
      linhaId: `item-${i}`,
      rotulo: `Produto ${i} 1 kg`,
      quantidade: 1,
    }))
    await prepararCenario(page, dez)
    await page.goto('/')
    await flutuante(page).click()
    await dialogo(page).getByRole('button', { name: 'Continuar minha lista' }).click()
    const campo = dialogo(page).getByLabel('Sua lista ou pergunta para a Mavi')
    await expect(comparar(page)).toBeInViewport({ ratio: 1 })
    await expect(campo).toBeInViewport({ ratio: 1 })
    await fotografar(page, 'lista-longa-390x844')

    await page.setViewportSize({ width: 390, height: 500 })
    await campo.focus()
    await expect(campo).toBeInViewport({ ratio: 1 })
    await expect(comparar(page)).toBeInViewport({ ratio: 1 })
    await dialogo(page).getByText('+ Adicionar mais itens').scrollIntoViewIfNeeded()
    await expect(dialogo(page).getByText('+ Adicionar mais itens')).toBeInViewport()
  })

  // Só encolhe a janela para a área que sobra acima do teclado; não substitui o teste em iPhone real.
  test('teclado aberto (simulado): campo inteiro à vista e última mensagem alcançável', async ({ page }) => {
    await prepararCenario(page, DOIS_PENDENTES)
    await page.goto('/')
    await abrirComQuatroItens(page)
    await page.setViewportSize({ width: 390, height: 500 })
    const campo = dialogo(page).getByLabel('Sua lista ou pergunta para a Mavi')
    await campo.focus()
    await expect(campo).toBeFocused()
    const ultimaMensagem = dialogo(page).getByText('Pronto, sua lista ficou assim:', { exact: true })
    await ultimaMensagem.scrollIntoViewIfNeeded()
    await expect(ultimaMensagem).toBeInViewport({ ratio: 1 })
    await expect(campo).toBeInViewport({ ratio: 1 })
    await fotografar(page, 'estado-teclado-390x500')
  })

  test('lista vazia: mensagem e chips, sem selo nem botão de continuar', async ({ page }) => {
    await prepararCenario(page, [])
    await page.goto('/')
    await expect(page.getByTestId('selo-mavi')).toHaveCount(0)
    await expect(page.getByRole('link', { name: /Continuar lista/ })).toHaveCount(0)
    await flutuante(page).click()
    await expect(
      dialogo(page).getByText('Oi! Me fala o que você precisa comprar que eu monto sua lista.', { exact: true }),
    ).toBeVisible()
    await dialogo(page).getByRole('button', { name: 'Colar minha lista' }).click()
    await expect(dialogo(page).getByLabel('Sua lista ou pergunta para a Mavi')).toBeFocused()
    await fotografar(page, 'lista-vazia-390x844')
  })

  test('começar do zero zera o contador em todo lugar', async ({ page }) => {
    await prepararCenario(page, DOIS_PENDENTES)
    await page.goto('/')
    await flutuante(page).click()
    await dialogo(page).getByRole('button', { name: 'Começar do zero' }).click()
    await expect(dialogo(page).getByRole('link', { name: 'Lista', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('selo-mavi')).toHaveCount(0)
    await expect(page.getByRole('link', { name: /Continuar lista/ })).toHaveCount(0)
  })

  test('foco preso no painel: Tab dá a volta sem sair dele', async ({ page }) => {
    await prepararCenario(page, DOIS_PENDENTES)
    await page.goto('/')
    await flutuante(page).click()
    await expect(dialogo(page).getByRole('button', { name: 'Começar do zero' })).toBeEnabled()
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press(i < 8 ? 'Tab' : 'Shift+Tab')
      expect(await dialogo(page).evaluate((janela) => janela.contains(document.activeElement))).toBe(true)
    }
  })

  test('/mavi em tela cheia, sem cabeçalho global, busca nem rodapé', async ({ page }) => {
    await prepararCenario(page, DOIS_PENDENTES)
    await page.goto('/mavi')
    await expect(page.getByRole('link', { name: 'Voltar para o Mercavel', exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Lista · 2', exact: true })).toHaveCount(1)
    await expect(page.getByRole('search')).toHaveCount(0)
    await expect(page.getByRole('contentinfo')).toHaveCount(0)
    await page.getByRole('button', { name: 'Continuar minha lista' }).click()
    await expect(page.getByRole('heading', { name: 'Sua lista · 2 itens', exact: true })).toBeVisible()
    await fotografar(page, 'rota-mavi-390x844')
  })
})

test.describe('360×740', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true })

  test('estado 03 inteiro e tocável', async ({ page }) => {
    await prepararCenario(page, DOIS_PENDENTES)
    await page.goto('/')
    await conferirSemRolagemLateral(page)
    // no topo, nesta tela, o vão mais perto fica ~138px acima do canto: o avatar espera a rolagem
    await rolarAteOAvatarAparecer(page, 0)
    await abrirComQuatroItens(page)
    await expect(comparar(page)).toBeInViewport({ ratio: 1 })
    const cortados = await dialogo(page)
      .locator('p span, h2, h3, a')
      .evaluateAll((textos) => textos.filter((t) => t.scrollWidth > t.clientWidth + 1).map((t) => t.textContent))
    expect(cortados).toEqual([])
    await conferirSemRolagemLateral(page)
    await fotografar(page, 'estado03-360x740')
  })
})

test.describe('1440×900', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('painel lateral direito de 400px com a página ao lado', async ({ page }) => {
    await prepararCenario(page, DOIS_PENDENTES)
    await page.goto('/')
    await abrirComQuatroItens(page)
    expect((await dialogo(page).boundingBox())?.width).toBe(400)
    await expect(comparar(page)).toBeInViewport({ ratio: 1 })
    await conferirSemRolagemLateral(page)
    await fotografar(page, 'desktop-1440x900')
  })
})
