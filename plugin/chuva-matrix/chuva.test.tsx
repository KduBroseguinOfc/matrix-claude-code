import { expect, test } from 'claude-code/testing'

import { avancar, buracoDoPainel, caracteresDoTexto, codificar, criar, criarBaralho, DENSIDADES, fraseCaixaVazia, lerComandoChuva, lerDensidadeDoTexto, pinturaDaCaixa, plantarMensagem, RITMO, sortearMensagem, traduzirDica } from './hooks/register'

const TOPO = { plugin: 'chuva-matrix', surface: 'terminal', component: 'Welcome' } as const

test('o topo mostra so o texto, sem chuva propria (a chuva e a do fundo)', async ($, on) => {
  on('env.get', () => ({ value: 'neo.anderson' }))
  const ui = await $.ui.mount({
    ...TOPO,
    props: { version: '2.1.337', model: 'Opus 5.5', plan: 'Max', cwd: '/home/neo/projeto', agent: null, isLive: true },
  })
  expect(await ui.find({ key: 'chuva-topo' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /ZION ONLINE  ·  operador neo\.anderson/ })).toBeDefined()
  await ui.unmount()
})

test('a chuva anda, fica rala e o tamanho do quadro bate', () => {
  const c = criar(40, 8, 0.86)
  const q1 = codificar(c)
  avancar(c, 1 / 120)
  const q2 = codificar(c)
  expect(q2).not.toBe(q1)
  expect(q1.length).toBe(Math.ceil((40 * 8 * 12) / 3) * 4)
  let acesas = 0
  for (let k = 0; k < 2400; k++) { avancar(c, 1 / 120); for (const b of c.brilho) if (b > 0) acesas++ }
  const media = acesas / (2400 * 40 * 8)
  expect(media).toBeGreaterThan(0.08) // grade pequena: o sorteio varia mais
  expect(media).toBeLessThan(0.6)
})

test('o arquivo de caracteres aceita so os de largura simples', () => {
  const lista = caracteresDoTexto('# comentario\nｱ 0 Z\nア 😀 ｶ\n')
  expect(lista.map(c => String.fromCodePoint(c)).join('')).toBe('ｱ0Zｶ')
  expect(caracteresDoTexto('# so comentario\n').length).toBeGreaterThan(10)
})

test('a velocidade e por segundo: 120 quadros de 1/120 s andam o mesmo que 20 de 1/20 s', () => {
  const a = criar(1, 400, 0.86); const b = criar(1, 400, 0.86)
  a.cab[0] = 0; a.vel[0] = 12; b.cab[0] = 0; b.vel[0] = 12
  for (let k = 0; k < 120; k++) avancar(a, 1 / 120)
  for (let k = 0; k < 20; k++) avancar(b, 1 / 20)
  expect(Math.abs((a.cab[0] ?? 0) - (b.cab[0] ?? 0))).toBeLessThan(0.01)
  expect(a.cab[0] ?? 0).toBeGreaterThan(11.9)
})

test('a linha do modo sai em portugues', async $ => {
  expect(traduzirDica('⏵⏵ auto mode on (shift+tab to cycle)')).toBe('⏵⏵ modo automático (shift+tab troca)')
  const ui = await $.ui.mount({
    plugin: 'chuva-matrix', surface: 'terminal', component: 'PromptHint',
    props: { isDraft: false, isWorking: false, hint: '⏵⏵ auto mode on (shift+tab to cycle)' },
  })
  expect(await ui.find({ type: 'Text', text: /modo automático/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /shift\+tab troca/ })).toBeDefined()
  await ui.unmount()
})

test('a chuva de fundo ocupa a janela inteira (tela cheia)', async $ => {
  const ui = await $.ui.mount({
    plugin: 'chuva-matrix', surface: 'terminal', component: 'Underlay',
    props: { columns: 100, rows: 40, isWorking: false, view: {} },
  })
  const r = await ui.find({ key: 'chuva-fundo' })
  expect(r).toBeDefined()
  expect(JSON.stringify(r)).toContain('"rows":40')
  await ui.unmount()
})

test('a traducao aceita espaco especial entre as palavras', () => {
  expect(traduzirDica('⏵⏵ auto mode on · (shift+tab to cycle)')).toBe('⏵⏵ modo automático · (shift+tab troca)')
})

test('so as colunas pares chovem', () => {
  const c = criar(30, 6, 0.66)
  for (let k = 0; k < 600; k++) avancar(c, 1 / 120)
  let impar = 0
  for (let y = 0; y < 6; y++) for (let x = 1; x < 30; x += 2) if ((c.brilho[y * 30 + x] ?? 0) > 0) impar++
  expect(impar).toBe(0)
})

test('as dicas sob a caixa saem em portugues, com agentes', () => {
  expect(traduzirDica('(shift+tab to cycle) · esc to interrupt · ← 1 agent')).toBe('(shift+tab troca) · esc interrompe · ← 1 agente')
  expect(traduzirDica('← 3 agents')).toBe('← 3 agentes')
})

test('desempenho: 30 quadros de uma janela de 260x60 em menos de 1 s', () => {
  const c = criar(260, 60, 0.86)
  const t0 = Date.now()
  for (let k = 0; k < 30; k++) { avancar(c, 1 / 30); codificar(c) }
  const ms = Date.now() - t0
  console.log(`30 quadros 260x60: ${ms} ms`)
  expect(ms).toBeLessThan(1000)
})

test('poucas celulas mudam de um quadro para o outro (tons)', () => {
  const c = criar(260, 60, 0.86)
  const um = (q: string) => Uint32Array.from({ length: 0 }) && q
  let antes = codificar(c); let mudou = 0; const n = 260 * 60
  for (let k = 0; k < 30; k++) {
    avancar(c, 1 / 30); const agora = codificar(c)
    for (let i = 0; i < agora.length; i += 16) if (agora.slice(i, i + 16) !== antes.slice(i, i + 16)) mudou++
    antes = um(agora)
  }
  const media = mudou / 30 / n
  console.log(`celulas que mudam por quadro: ~${Math.round(media * 100)}%`)
  expect(media).toBeLessThan(0.2)
})

test('densidade do fundo numa janela de 260x60', () => {
  const c = criar(260, 60, 0.93, 0.35)
  let inicio = 0
  for (const b of c.brilho) if (b > 0) inicio++
  console.log(`fundo 260x60 logo ao abrir: ${Math.round(inicio / (260 * 60) * 100)}% aceso`)
  let acesas = 0
  for (let k = 0; k < 900; k++) { avancar(c, 1 / 30); if (k >= 300) for (const b of c.brilho) if (b > 0) acesas++ }
  const media = acesas / (600 * 260 * 60)
  console.log(`fundo 260x60: ${Math.round(media * 100)}% da janela acesa (${Math.round(media * 200)}% das colunas que chovem)`)
  expect(media).toBeGreaterThan(0.12)
  expect(media).toBeLessThan(0.35)
})

test('o baralho de frases nao repete antes de usar todas', () => {
  const lista = Array.from({ length: 300 }, (_, i) => `frase ${i}`)
  const tirar = criarBaralho(lista)
  const vistas = new Set<string>()
  for (let i = 0; i < 300; i++) vistas.add(tirar() ?? '')
  expect(vistas.size).toBe(300)
  let anterior = ''
  for (let i = 0; i < 3000; i++) { const f = tirar() ?? ''; expect(f).not.toBe(anterior); anterior = f }
})

test('o pensando passa adiante quando ha um estado especial', async $ => {
  const ui = await $.ui.mount({
    plugin: 'chuva-matrix', surface: 'terminal', component: 'Spinner',
    props: { word: 'Sauteing', message: 'Aguardando', suffix: '…', mode: 'thinking' },
  })
  await ui.unmount()
})

test('o fundo sai mais apagado que o topo (intensidade 0.7)', () => {
  const brilhoMax = (int: number): number => {
    const c = criar(40, 20, 0.93, 0.35); c.intensidade = int
    for (let k = 0; k < 90; k++) avancar(c, 1 / 30)
    const u = Uint8Array.from(atob(codificar(c)), ch => ch.charCodeAt(0))
    const w = new Uint32Array(u.buffer)
    let max = 0
    for (let i = 0; i < w.length; i += 3) if ((w[i] ?? 32) !== 32) max = Math.max(max, ((w[i + 1] ?? 0) >> 8) & 255)
    return max
  }
  const topo = brilhoMax(1); const fundo = brilhoMax(0.7)
  console.log(`verde mais forte: topo ${topo}, fundo ${fundo}`)
  expect(fundo).toBeLessThanOrEqual(Math.round(topo * 0.72))
})

test('a chuva nao entra no painel da barra de status, mas chove em volta', () => {
  const cols = 260; const rows = 60
  const c = criar(cols, rows, 0.93, 0.05)
  for (let k = 0; k < 300; k++) avancar(c, 1 / 30)
  c.buraco = buracoDoPainel(cols, rows, { cols, w: 160, esq: 48, linhas: 5 })
  const u = Uint8Array.from(atob(codificar(c)), ch => ch.charCodeAt(0)); const w = new Uint32Array(u.buffer)
  let dentro = 0; let fora = 0
  for (let y = 50; y < rows; y++) for (let x = 0; x < cols; x++) {
    const aceso = (w[(y * cols + x) * 3] ?? 32) !== 32
    const b = c.buraco
    if (x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1) { if (aceso) dentro++ } else if (aceso) fora++
  }
  console.log(`no rodape: ${dentro} caracteres dentro do painel, ${fora} em volta`)
  expect(dentro).toBe(0)
  expect(fora).toBeGreaterThan(0)
})

test('o buraco acompanha a janela quando ela muda de tamanho', () => {
  // a barra gravou com a janela em 120 colunas; a janela foi para 260 (tela cheia)
  const g = { cols: 120, w: 116, esq: 0, linhas: 5, wmin: 82, maxw: 160 }
  expect(buracoDoPainel(260, 60, g)).toEqual({ x0: 49, x1: 211, y0: 53, y1: 59 }) // como a barra desenha em 260: recuo 48, largura 160
  expect(buracoDoPainel(120, 60, g)).toEqual({ x0: 1, x1: 119, y0: 53, y1: 59 })
})

test('as mensagens digitadas saem na cor propria; as outras ficam como o Claude Code desenha', async $ => {
  const minha = await $.ui.mount({
    plugin: 'chuva-matrix', surface: 'terminal', component: 'UserMessage',
    props: { text: 'oi, testando a cor', origin: { kind: 'composer' }, isExpanded: false },
  })
  const txt = await minha.find({ type: 'Text', text: /testando a cor/ })
  expect(JSON.stringify(txt)).toContain('#39ff14')
  await minha.unmount()
  const aviso = await $.ui.mount({
    plugin: 'chuva-matrix', surface: 'terminal', component: 'UserMessage',
    props: { text: 'tarefa terminou', origin: { kind: 'task-notification' }, isExpanded: false },
  })
  expect(JSON.stringify(await aviso.find({ type: 'Text', text: /tarefa terminou/ }) ?? {})).not.toContain('#39ff14')
  await aviso.unmount()
})

test('caixa de digitacao: negrito e cor no texto, caractere da chuva antes, nada na caixa vazia', () => {
  expect(pinturaDaCaixa('', 3)).toEqual([])
  const p = pinturaDaCaixa('oi neo', 3)
  expect(p[0]).toEqual({ start: 0, end: 6, bold: true, color: '#39ff14' })
  expect(p[1]?.start).toBe(0); expect(p[1]?.end).toBe(0); expect((p[1]?.virtualText ?? '').length).toBe(2)
  expect(pinturaDaCaixa('oi neo', 4)[1]?.virtualText).not.toBe(p[1]?.virtualText)
})

test('a frase da caixa vazia e uma por sessao', async $ => {
  expect(fraseCaixaVazia('abc')).toBe(fraseCaixaVazia('abc'))
  const ui = await $.ui.mount({ plugin: 'chuva-matrix', surface: 'terminal', component: 'Placeholder', props: { text: null, sessionId: 'abc', file: null } })
  await ui.unmount()
})

test('densidades: densa > media > leve, e o modelo fio igual ao GIF', () => {
  const medir = (d: 'densa' | 'media' | 'leve'): number => {
    const p = DENSIDADES[d]
    const c = criar(260, 60, p.decai, p.pausa, p.modelo, p.pausaMin, p.pausaMax)
    let acesas = 0
    for (let k = 0; k < 900; k++) { avancar(c, 1 / 30); if (k >= 300) for (const b of c.brilho) if (b > 0) acesas++ }
    return acesas / (600 * 260 * 60)
  }
  const densa = medir('densa'); const media = medir('media'); const leve = medir('leve')
  console.log(`acesas: densa ${Math.round(densa * 100)}% · media ${Math.round(media * 100)}% · leve ${Math.round(leve * 100)}%`)
  expect(densa).toBeGreaterThan(media)
  expect(media).toBeGreaterThan(leve)
  expect(media).toBeGreaterThan(0.035) // com a camada distante (fios curtos e apagados) a media fica em ~5%
  expect(leve).toBeGreaterThan(0.015)
})

test('o comando /chuva entende as densidades com ou sem acento', () => {
  expect(lerDensidadeDoTexto(' Média ')).toBe('media')
  expect(lerDensidadeDoTexto('densa')).toBe('densa')
  expect(lerDensidadeDoTexto('forte')).toBeUndefined()
})

test('profundidade: ha fios perto (vivos) e longe (apagados)', () => {
  const p = DENSIDADES.media
  const c = criar(200, 40, p.decai, p.pausa, p.modelo, p.pausaMin, p.pausaMax)
  for (let k = 0; k < 300; k++) avancar(c, 1 / 30)
  const camadas = new Set<number>()
  for (let x = 0; x < 200; x += 2) camadas.add(Math.round((c.prof[x] ?? 1) * 100))
  expect(camadas.has(100)).toBe(true)
  expect(camadas.has(42)).toBe(true)
  let maxLonge = 0
  for (let x = 0; x < 200; x += 2) if ((c.prof[x] ?? 1) < 1) for (let y = 0; y < 40; y++) maxLonge = Math.max(maxLonge, c.brilho[y * 200 + x] ?? 0)
  expect(maxLonge).toBeLessThanOrEqual(0.43)
})

test('cometa: as casas logo atras da ponta ficam marcadas', () => {
  const p = DENSIDADES.media
  const c = criar(200, 40, p.decai, p.pausa, p.modelo, p.pausaMin, p.pausaMax)
  let cometa = 0
  for (let k = 0; k < 120; k++) { avancar(c, 1 / 30); for (const v of c.cabeca) if (v === 2) cometa++ }
  expect(cometa).toBeGreaterThan(0)
})

test('mensagem escondida: a gota escreve o texto de cima para baixo', () => {
  const p = DENSIDADES.media
  const c = criar(60, 30, p.decai, p.pausa, p.modelo, p.pausaMin, p.pausaMax)
  for (let x = 0; x < 60; x += 2) c.cab[x] = -20 // todas em pausa
  expect(plantarMensagem(c, 'Wake up neo')).toBe(true)
  const x = c.msg.findIndex(m => m !== '')
  for (let k = 0; k < 200; k++) avancar(c, 1 / 30)
  let col = ''
  for (let y = 0; y < 30; y++) { const v = c.letra[y * 60 + x] ?? 0; if (v !== 0) col += String.fromCodePoint(v) }
  expect(col).toContain('WAKE UP NEO')
  expect(sortearMensagem().length).toBeGreaterThan(3)
})

test('ritmo: mais rapido trabalhando que parado', () => {
  expect(RITMO.trabalhando).toBeGreaterThan(1)
  expect(RITMO.parado).toBeLessThan(1)
})

test('o /chuva entende densidade e tom, juntos ou separados', () => {
  expect(lerComandoChuva('densa')).toEqual({ densidade: 'densa' })
  expect(lerComandoChuva('Escura')).toEqual({ brilho: 0.45 })
  expect(lerComandoChuva('media clara')).toEqual({ densidade: 'media', brilho: 1 })
  expect(lerComandoChuva('brilho 55')).toEqual({ brilho: 0.55 })
  expect(lerComandoChuva('leve 30%')).toEqual({ densidade: 'leve', brilho: 0.3 })
  expect(lerComandoChuva('tom 5').erro).toBeDefined()
  expect(lerComandoChuva('forte').erro).toBeDefined()
})
