import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

// Chuva da Matrix animada no Claude Code (terminal):
//  - no TOPO da sessao, no lugar do logo: so o texto "ZION ONLINE" (a chuva ali e a do fundo; componente Welcome);
//  - ATRAS da janela inteira, como plano de fundo (componente Underlay, so na
//    tela cheia): o terminal so pinta a chuva onde a tela esta vazia, nunca em cima de texto, borda
//    ou do que se digita, com uma casa de folga de cada lado: o texto fica num "balao" sem chuva.
//  - frase do "pensando" trocada a cada 30 s, sem repetir ate passar por todas (componente Spinner);
//  - dicas sob a caixa de digitacao em portugues (componente PromptHint).
//  - as mensagens que a pessoa digita numa cor propria, diferente da das respostas (componente UserMessage);
//  - na caixa de digitacao: o texto em negrito e na mesma cor, um caractere da chuva antes dele trocando
//    sozinho ($.prompt.paint) e uma frase da Matrix no lugar do exemplo da caixa vazia (Placeholder).
// Cada lugar e uma grade de caracteres (Raster) repintada ~15 vezes por segundo com $.ui.blit.
// Como no filme: so a cabeca de cada coluna anda (quase branca), o rastro apaga aos poucos,
// cada coluna cai numa velocidade, alguns caracteres do rastro trocam ("tremido") e ha pausas
// entre as gotas.

const GLIFOS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ012345789Z:'
const PADRAO_CODIGOS: number[] = Array.from(GLIFOS, ch => ch.codePointAt(0) ?? 0x30)
let CODIGOS: number[] = PADRAO_CODIGOS
const PADRAO = 0x01000000 // cor padrao do terminal (fundo)
const ESPACO = 0x20
const QUADRO_MS = 1000 / 120 // ate 120 repinturas por segundo (o terminal mostra umas 60 e junta o resto)
const REF_S = 0.05 // decai e tremido sao calibrados para um quadro de 50 ms; o tempo real corrige
const FUNDO_MS = 1000 / 30 // o fundo cobre a janela inteira: 30 quadros por segundo bastam e poupam CPU e rede
const PAINEL_RECUO = 2 // colunas que o Claude Code deixa antes da barra de status
const FUNDO_INTENSIDADE = 0.7 // tom padrao da chuva: 70% do brilho (mais "transparente" sobre o fundo preto)
export const TONS_CHUVA = { clara: 1, normal: 0.7, escura: 0.45 } as const // /chuva clara | normal | escura
let brilho = FUNDO_INTENSIDADE // tom atual (0.1 a 1); /chuva brilho 10-100 para ajuste fino
const TONS = 8 // brilho em 8 tons: a celula so muda de cor ao trocar de tom (o terminal so manda o que mudou)
const ARQUIVO_CARACTERES = '/.claude/chuva-caracteres.txt' // dentro do HOME; relido a cada 5 s
const COR_CABECA = 0xd8ffd8

type Chuva = {
  cols: number
  rows: number
  decai: number // quanto o brilho cai a cada 50 ms (0.86 = rastro longo)
  pausa: number // pausa maxima antes de uma gota recomecar, em alturas da area (4 = rala; 0.8 = tela cheia)
  modelo: 'decai' | 'fio' // decai: o brilho apaga com o tempo; fio: cada gota e um fio de comprimento proprio (igual ao GIF)
  pausaMin: number // modelo fio: pausa entre uma gota e a seguinte, em fileiras (minimo e maximo)
  pausaMax: number
  rastro: Float32Array // modelo fio: comprimento do fio de cada coluna, em fileiras
  buraco?: { x0: number; x1: number; y0: number; y1: number } // retangulo sem chuva (o painel da barra de status)
  intensidade: number // 1 = brilho total; menos que 1 apaga a chuva (efeito de transparencia sobre o fundo preto)
  cab: Float32Array // fileira da cabeca de cada coluna (negativo = pausa antes de cair)
  vel: Float32Array // fileiras por segundo
  brilho: Float32Array // 0..1 por celula
  glifo: Uint16Array // indice em CODIGOS
  cabeca: Uint8Array // 1 = ponta da gota neste quadro; 2 = brilho logo atras da ponta (cometa)
  prof: Float32Array // modelo fio: camada da coluna (1 = perto, viva e rapida; 0.42 = longe, apagada e lenta)
  letra: Uint32Array // caractere fixo da celula (mensagem escondida); 0 = o glifo sorteado
  msg: string[] // mensagem que a proxima gota da coluna vai escrever ('' = nenhuma)
  msgPos: Int16Array // proxima letra da mensagem
  ritmo: number // multiplica a velocidade: mais rapida enquanto o Claude trabalha, mais lenta parado
}

const sorteia = (n: number): number => Math.floor(Math.random() * n)
const novaVel = (): number => 8 + Math.random() * 10 // fileiras por SEGUNDO (8 a 18), seja qual for o quadro
const PROF_LONGE = 0.42 // brilho da camada distante
const camadaFio = (): number => (Math.random() < 0.55 ? PROF_LONGE : 1) // mais da metade das colunas fica ao fundo
const velFio = (prof = 1): number => (prof < 1 ? 5 + Math.random() * 3 // longe: lenta
  : Math.random() < 1 / 3 ? 20 + Math.random() * 6 : 9 + Math.random() * 5) // perto: 1/3 corre rapido
const rastroFio = (prof = 1): number => (prof < 1 ? 5 + Math.random() * 5 : 8 + Math.random() * 10)
export const RITMO = { trabalhando: 1.35, parado: 0.75 } // velocidade da chuva de fundo conforme o Claude trabalha
const COR_COMETA = 0x9dffb0 // brilho logo atras da ponta

// Densidade da chuva de fundo (comando /chuva ou ~/.claude/chuva-matrix.json): densa = brilho que apaga com o
// tempo (~16% da tela acesa); media = fios iguais aos do GIF do Windows Terminal (~9%); leve = os mesmos fios, mais espacados
export type Densidade = 'densa' | 'media' | 'leve'
export const DENSIDADES: Readonly<Record<Densidade, { modelo: 'decai' | 'fio'; decai: number; pausa: number; pausaMin: number; pausaMax: number }>> = {
  densa: { modelo: 'decai', decai: 0.93, pausa: 0.35, pausaMin: 0, pausaMax: 0 },
  media: { modelo: 'fio', decai: 0.93, pausa: 0, pausaMin: 0, pausaMax: 10 },
  leve: { modelo: 'fio', decai: 0.93, pausa: 0, pausaMin: 15, pausaMax: 70 },
}
let densidade: Densidade = 'media'
const ARQUIVO_DENSIDADE = '/.claude/chuva-matrix.json' // dentro do HOME: {"densidade": "densa"|"media"|"leve", "brilho": 10-100}

export function criar(cols: number, rows: number, decai: number, pausa = 4, modelo: 'decai' | 'fio' = 'decai', pausaMin = 12, pausaMax = 45): Chuva {
  const n = cols * rows
  const c: Chuva = {
    cols, rows, decai, pausa, intensidade: 1, modelo, pausaMin, pausaMax,
    cab: new Float32Array(cols), vel: new Float32Array(cols), rastro: new Float32Array(cols), prof: new Float32Array(cols).fill(1),
    letra: new Uint32Array(n), msg: new Array<string>(cols).fill(''), msgPos: new Int16Array(cols), ritmo: 1,
    brilho: new Float32Array(n), glifo: new Uint16Array(n), cabeca: new Uint8Array(n),
  }
  for (let x = 0; x < cols; x++) {
    if (modelo === 'fio') { const pr = camadaFio(); c.prof[x] = pr; c.cab[x] = -Math.random() * (rows + pausaMax); c.vel[x] = velFio(pr); c.rastro[x] = rastroFio(pr) }
    else { c.cab[x] = -Math.random() * rows * Math.max(1, pausa); c.vel[x] = novaVel() }
  }
  for (let i = 0; i < n; i++) c.glifo[i] = sorteia(CODIGOS.length)
  for (let k = 0; k < Math.max(80, rows * 4); k++) avancar(c, REF_S) // ja comeca chovendo (a tela cheia de saida)
  return c
}

// A ponta passou pela celula: grava um caractere novo, ou a proxima letra da mensagem escondida da coluna
function gravar(c: Chuva, x: number, y: number): void {
  const i = y * c.cols + x
  const m = c.msg[x] ?? ''
  if (m !== '') {
    const k = c.msgPos[x] ?? 0
    c.letra[i] = m.codePointAt(k) ?? 0
    c.msgPos[x] = k + 1
    if (k + 1 >= m.length) c.msg[x] = ''
  } else { c.letra[i] = 0; c.glifo[i] = sorteia(CODIGOS.length) }
}

// Mensagem escondida: a proxima gota de uma coluna em pausa escreve o texto de cima para baixo, devagar para ler
export function plantarMensagem(c: Chuva, texto: string): boolean {
  const t = [...texto.toUpperCase()].filter(ch => { const cp = ch.codePointAt(0) ?? 0; return cp >= 0x20 && cp <= 0x7e }).join('')
  if (t.trim() === '' || t.length > c.rows - 2) return false
  const livres: number[] = []
  for (let x = 0; x < c.cols; x += 2) if ((c.cab[x] ?? 0) < -1 && (c.msg[x] ?? '') === '') livres.push(x)
  const x = livres[Math.floor(Math.random() * livres.length)]
  if (x === undefined) return false
  c.msg[x] = t; c.msgPos[x] = 0; c.vel[x] = 7; c.prof[x] = 1; c.rastro[x] = Math.max(t.length + 4, 12)
  c.cab[x] = Math.max(c.cab[x] ?? -1, -3)
  return true
}

export function avancar(c: Chuva, dt: number): void {
  if (c.modelo === 'fio') { avancarFio(c, dt); return }
  const { cols, rows } = c
  const fator = Math.pow(c.decai, dt / REF_S)
  const tremido = 0.015 * (dt / REF_S)
  for (let i = 0; i < c.brilho.length; i++) {
    const b = (c.brilho[i] ?? 0) * fator
    c.brilho[i] = b < 0.05 ? 0 : b
    if (b >= 0.05 && (c.letra[i] ?? 0) === 0 && Math.random() < tremido) c.glifo[i] = sorteia(CODIGOS.length) // tremido
  }
  c.cabeca.fill(0)
  for (let x = 0; x < cols; x += 2) { // uma coluna vazia entre duas de chuva, como no filme
    const antes = Math.floor(c.cab[x] ?? 0)
    const pos = (c.cab[x] ?? 0) + (c.vel[x] ?? 10) * dt
    c.cab[x] = pos
    const agora = Math.floor(pos)
    for (let y = Math.max(antes + 1, 0); y <= Math.min(agora, rows - 1); y++) {
      gravar(c, x, y) // a cabeca grava um caractere novo por onde passa
      c.brilho[y * cols + x] = 1
    }
    if (agora >= 0 && agora < rows) { const i = agora * cols + x; c.brilho[i] = 1; c.cabeca[i] = 1 }
    if (agora >= rows + 2) { c.cab[x] = -(Math.min(rows, 8) + Math.random() * rows * c.pausa); c.vel[x] = novaVel() } // pausa e recomeca
  }
}

// Modelo "fio" (o do GIF): cada coluna e um fio de comprimento proprio; o brilho cai pela distancia ate a ponta
function avancarFio(c: Chuva, dt: number): void {
  const { cols, rows } = c
  const tremido = 0.015 * (dt / REF_S)
  c.cabeca.fill(0)
  for (let x = 0; x < cols; x += 2) {
    const antes = Math.floor(c.cab[x] ?? 0)
    let pos = (c.cab[x] ?? 0) + (c.vel[x] ?? 10) * dt
    const agora = Math.floor(pos)
    for (let y = Math.max(antes + 1, 0); y <= Math.min(agora, rows - 1); y++) gravar(c, x, y)
    let ras = c.rastro[x] ?? 12
    if (pos - ras >= rows) { // o fio saiu inteiro por baixo: pausa e recomeca com outra velocidade e outro comprimento
      const pr = camadaFio(); c.prof[x] = pr
      pos = -(c.pausaMin + Math.random() * (c.pausaMax - c.pausaMin)); c.vel[x] = velFio(pr); ras = rastroFio(pr); c.rastro[x] = ras
    }
    c.cab[x] = pos
    const pr = c.prof[x] ?? 1
    for (let y = 0; y < rows; y++) {
      const i = y * cols + x
      const d = pos - y
      if (d >= 0 && d < ras) {
        const b = (d < 1 ? 1 : Math.pow(1 - d / ras, 1.4)) * pr
        c.brilho[i] = b < 0.04 ? 0 : b
        if (d < 1) c.cabeca[i] = 1
        else if (d < 2.5 && pr >= 1) c.cabeca[i] = 2 // cometa: as casas logo atras da ponta brilham mais
        else if ((c.letra[i] ?? 0) === 0 && Math.random() < tremido) c.glifo[i] = sorteia(CODIGOS.length) // tremido
      } else c.brilho[i] = 0
    }
  }
}

// Escurece a cor inteira por igual (o "transparente" sobre o fundo preto)
const escala = (rgb: number, f: number): number =>
  (Math.round(((rgb >> 16) & 255) * f) << 16) | (Math.round(((rgb >> 8) & 255) * f) << 8) | Math.round((rgb & 255) * f)
const cor = (b: number): number => (Math.round(40 + 215 * b) << 8) | Math.round(14 + 51 * b)

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const ch = (v: number): string => B64[v & 63] ?? 'A'
function base64(u: Uint8Array): string {
  const nativo = (u as unknown as { toBase64?: () => string }).toBase64
  if (typeof nativo === 'function') return nativo.call(u)
  const g = (k: number): number => u[k] ?? 0
  let s = ''
  let i = 0
  for (; i + 2 < u.length; i += 3) {
    const v = (g(i) << 16) | (g(i + 1) << 8) | g(i + 2)
    s += ch(v >> 18) + ch(v >> 12) + ch(v >> 6) + ch(v)
  }
  const r = u.length - i
  if (r === 1) { const v = g(i) << 16; s += ch(v >> 18) + ch(v >> 12) + '==' }
  if (r === 2) { const v = (g(i) << 16) | (g(i + 1) << 8); s += ch(v >> 18) + ch(v >> 12) + ch(v >> 6) + '=' }
  return s
}

export function codificar(c: Chuva): string {
  const n = c.cols * c.rows
  const w = new Uint32Array(n * 3)
  const bur = c.buraco
  for (let i = 0; i < n; i++) {
    const k = i * 3
    if (bur !== undefined) {
      const x = i % c.cols; const y = (i - x) / c.cols
      if (x >= bur.x0 && x < bur.x1 && y >= bur.y0 && y < bur.y1) { w[k] = ESPACO; w[k + 1] = PADRAO; w[k + 2] = PADRAO; continue }
    }
    const b = c.brilho[i] ?? 0
    if (b <= 0) { w[k] = ESPACO; w[k + 1] = PADRAO; w[k + 2] = PADRAO; continue }
    w[k] = (c.letra[i] ?? 0) !== 0 ? (c.letra[i] ?? ESPACO) : CODIGOS[(c.glifo[i] ?? 0) % CODIGOS.length] ?? ESPACO
    const cab = c.cabeca[i] ?? 0
    const base = cab === 1 ? (b >= 1 ? COR_CABECA : escala(COR_CABECA, b)) : cab === 2 ? COR_COMETA : cor(Math.ceil(b * TONS) / TONS)
    w[k + 1] = c.intensidade >= 1 ? base : escala(base, c.intensidade)
    w[k + 2] = PADRAO
  }
  return base64(new Uint8Array(w.buffer))
}

// Caracteres do arquivo: separados por espaco, linhas com # ignoradas; so os de largura 1 do BMP
// (o terminal recusa o desenho inteiro com um caractere largo, como emoji ou katakana de largura cheia).
export function caracteresDoTexto(texto: string): number[] {
  const largo = (cp: number): boolean =>
    (cp >= 0x1100 && cp <= 0x115f) || (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe4f) || (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6)
  const lista: number[] = []
  for (const linha of texto.split('\n')) {
    if (linha.trim().startsWith('#')) continue
    for (const pedaco of linha.split(/\s+/)) {
      const cp = pedaco.codePointAt(0)
      if (cp === undefined || cp < 0x21 || cp > 0xffff || (cp >= 0xd800 && cp <= 0xdfff)) continue
      if ((cp >= 0x0300 && cp <= 0x036f) || largo(cp)) continue
      lista.push(cp)
    }
  }
  return lista.length > 0 ? lista : PADRAO_CODIGOS
}

// Dicas sob a caixa de digitacao em portugues. O "⏵⏵ auto mode on" NAO chega ao mod: o Claude Code
// desenha o nome do modo fora do texto da dica (conferido em 18/12/2026), entao ele fica em ingles.
const TRADUCOES: ReadonlyArray<readonly [RegExp, string]> = [
  [/auto\s+mode\s+on/gi, 'modo automático'],
  [/accept\s+edits\s+on/gi, 'aceitar edições'],
  [/plan\s+mode\s+on/gi, 'modo de planejamento'],
  [/bypass\s+permissions\s+on/gi, 'sem pedir permissão'],
  [/\(\s*shift\s*\+\s*tab\s+to\s+cycle\s*\)/gi, '(shift+tab troca)'],
  [/esc\s+to\s+interrupt/gi, 'esc interrompe'],
  [/\?\s+for\s+shortcuts/gi, '? atalhos'],
  [/(\d+)\s+agents\b/gi, '$1 agentes'],
  [/(\d+)\s+agent\b/gi, '$1 agente'],
]
const COR_DO_MODO: Readonly<Record<string, string>> = {
  'modo automático': 'warning', 'aceitar edições': 'autoAccept', 'modo de planejamento': 'planMode', 'sem pedir permissão': 'error',
}
export function traduzirDica(dica: string): string {
  let t = dica.replace(/[\u00a0\u2000-\u200b\u202f\u205f\u3000]/g, ' ') // espacos especiais viram espaco comum
  for (const [re, s] of TRADUCOES) t = t.replace(re, s)
  return t
}
const MODO_RE = /^(.*?)((?:⏵⏵|⏸|⏵)?\s*)(modo automático|aceitar edições|modo de planejamento|sem pedir permissão)(.*)$/s

// Frases do "pensando": lidas do spinnerVerbs do ~/.claude/settings.json; um baralho embaralhado entrega
// uma por vez e so embaralha de novo depois de usar todas (nenhuma repete antes disso).
const TROCA_FRASE_MS = 30_000
const tique = atom({ plugin: 'chuva-matrix', key: 'tique' } as const, 0)
export function criarBaralho(lista: readonly string[]): () => string | undefined {
  let monte: string[] = []
  let ultima: string | undefined
  return () => {
    if (lista.length === 0) return undefined
    if (monte.length === 0) {
      monte = [...lista]
      for (let i = monte.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = monte[i] ?? ''; monte[i] = monte[j] ?? ''; monte[j] = t }
      if (monte.length > 1 && monte[monte.length - 1] === ultima) monte.unshift(monte.pop() ?? '') // nao repete na virada do baralho
    }
    ultima = monte.pop()
    return ultima
  }
}
let frases: string[] = []
let tirar = criarBaralho(frases)
let chaveFrase = ''
let fraseAtual: string | undefined

// Onde o painel da barra de status esta, gravado pelo statusline-verde.sh a cada redesenho
type Geometria = { cols: number; w: number; esq: number; linhas: number; wmin?: number; maxw?: number }
let geometria: Geometria | undefined
export function buracoDoPainel(cols: number, rows: number, g: Geometria): { x0: number; x1: number; y0: number; y1: number } {
  // Se a janela mudou de tamanho depois que a barra gravou, refaz a conta da barra com a largura atual
  // (tela = colunas - 4; painel = tela, entre a largura minima e 160; centralizado quando sobra espaco).
  let w = g.w; let esq = g.esq
  if (g.cols !== cols) {
    const tela = cols - 4
    w = Math.max(g.wmin ?? 0, Math.min(tela, g.maxw ?? 160))
    esq = tela > w ? Math.floor((tela - w) / 2) : 0
  }
  // painel: as linhas logo acima da ultima (a do modo), com uma casa de folga em volta
  return {
    x0: Math.max(0, PAINEL_RECUO + esq - 1), x1: Math.min(cols, PAINEL_RECUO + esq + w + 1),
    y0: Math.max(0, rows - 1 - g.linhas - 1), y1: Math.max(0, rows - 1),
  }
}
function aplicarBuraco(): void {
  for (const l of lugares.values()) {
    if (l.key !== 'chuva-fundo') continue
    l.chuva.buraco = geometria === undefined ? undefined : buracoDoPainel(l.chuva.cols, l.chuva.rows, geometria)
  }
}

// Cor da letra das mensagens que a pessoa digita (as respostas usam a cor "text" do tema)
const COR_MINHAS_MENSAGENS = '#39ff14' // "fosforo": verde-limao dos monitores antigos
const COR_DIGITANDO: string | undefined = COR_MINHAS_MENSAGENS // cor do texto enquanto se digita (undefined = so negrito)
const CAIXA_GLIFO_MS = 300 // a cada quanto troca o caractere da chuva antes do texto digitado
const FRASES_CAIXA_VAZIA = [
  'Siga o coelho branco… digite aqui', 'Wake up, Neo… digite aqui', 'Pílula vermelha ou azul? Digite aqui',
  'O Oráculo está ouvindo… digite aqui', 'Não existe colher. Digite aqui', 'Zion aguarda suas ordens… digite aqui',
  'A Matrix tem você… digite aqui', 'Toc, toc… digite aqui',
]
export function fraseCaixaVazia(sessionId: string): string {
  let h = 0
  for (const ch of sessionId) h = (h * 31 + (ch.codePointAt(0) ?? 0)) >>> 0
  return FRASES_CAIXA_VAZIA[h % FRASES_CAIXA_VAZIA.length] ?? 'Digite aqui'
}
let glifoCaixa = 0
export function pinturaDaCaixa(texto: string, glifo: number): { start: number; end: number; bold?: boolean; color?: string; virtualText?: string }[] {
  if (texto === '') return []
  const ch = String.fromCodePoint(CODIGOS[glifo % CODIGOS.length] ?? 0x30)
  return [
    { start: 0, end: texto.length, bold: true, ...(COR_DIGITANDO !== undefined ? { color: COR_DIGITANDO } : {}) },
    { start: 0, end: 0, virtualText: `${ch} `, color: '#00ff41' },
  ]
}

let casa: string | undefined
let quemLogin = ''
let ritmoAtual = RITMO.parado // ritmo atual da chuva de fundo
const MENSAGEM_A_CADA_S = 45 // em media, uma mensagem escondida a cada 45 s na chuva de fundo
const MENSAGENS = ['WAKE UP NEO', 'SIGA O COELHO BRANCO', 'NAO EXISTE COLHER', 'TOC TOC NEO', 'A MATRIX TEM VOCE', 'ZION ONLINE']
export function sortearMensagem(): string {
  const lista = quemLogin !== '' ? [...MENSAGENS, `WAKE UP ${quemLogin}`] : MENSAGENS
  return lista[Math.floor(Math.random() * lista.length)] ?? 'WAKE UP NEO'
}
// Troca a densidade e refaz a chuva de fundo ja desenhada, no mesmo tamanho (o buraco do painel continua)
function trocarDensidade(nova: Densidade): void {
  if (nova === densidade) return
  densidade = nova
  for (const l of lugares.values()) {
    if (l.key !== 'chuva-fundo') continue
    const d = DENSIDADES[nova]
    const chuva = criar(l.chuva.cols, l.chuva.rows, d.decai, d.pausa, d.modelo, d.pausaMin, d.pausaMax)
    chuva.intensidade = l.chuva.intensidade; chuva.buraco = l.chuva.buraco; chuva.ritmo = l.chuva.ritmo
    l.chuva = chuva; l.dens = nova
  }
}
// Le os argumentos do /chuva: densidade e/ou tom, em qualquer ordem ("densa escura", "brilho 55", "media clara")
export function lerComandoChuva(args: string): { densidade?: Densidade; brilho?: number; erro?: string } {
  const r: { densidade?: Densidade; brilho?: number; erro?: string } = {}
  const partes = args.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/).filter(x => x !== '')
  for (let i = 0; i < partes.length; i++) {
    const t = partes[i] ?? ''
    if (t in DENSIDADES) { r.densidade = t as Densidade; continue }
    if (t in TONS_CHUVA) { r.brilho = TONS_CHUVA[t as keyof typeof TONS_CHUVA]; continue }
    const num = t === 'brilho' || t === 'tom' ? partes[++i] : t
    const n = Number((num ?? '').replace('%', ''))
    if (Number.isFinite(n) && n >= 10 && n <= 100) { r.brilho = Math.round(n) / 100; continue }
    r.erro = `nao entendi "${t}"`; break
  }
  return r
}

// Troca o tom da chuva de fundo na hora
function trocarBrilho(novo: number): void {
  brilho = Math.min(1, Math.max(0.1, novo))
  for (const l of lugares.values()) if (l.key === 'chuva-fundo') l.chuva.intensidade = brilho
}

export function lerDensidadeDoTexto(arg: string): Densidade | undefined {
  const t = arg.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  return t in DENSIDADES ? (t as Densidade) : undefined
}

type Lugar = { requestId: string; key: string; chuva: Chuva; ocupado: boolean; recusas: number; parado: boolean; ultimo: number; intervalo: number; dens?: Densidade }
const lugares = new Map<string, Lugar>()

function lugar(requestId: string, key: string, cols: number, rows: number, decai: number, intervalo = 0, pausa = 4, intensidade = 1, dens?: Densidade): Lugar {
  const id = `${requestId}|${key}`
  let l = lugares.get(id)
  if (l === undefined || l.chuva.cols !== cols || l.chuva.rows !== rows || l.dens !== dens) {
    const d = dens === undefined ? undefined : DENSIDADES[dens]
    const chuva = d === undefined ? criar(cols, rows, decai, pausa) : criar(cols, rows, d.decai, d.pausa, d.modelo, d.pausaMin, d.pausaMax)
    chuva.intensidade = intensidade
    l = { requestId, key, chuva, ocupado: false, recusas: 0, parado: false, ultimo: Date.now(), intervalo, dens }
    lugares.set(id, l)
  }
  l.recusas = 0
  return l
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const home = await $.env.get('HOME')
    const lerCaracteres = async (): Promise<void> => {
      if (home === undefined) return
      try { CODIGOS = caracteresDoTexto(String(await $.fs.read(`${home}${ARQUIVO_CARACTERES}`))) } catch { CODIGOS = PADRAO_CODIGOS }
    }
    await lerCaracteres()
    casa = home
    quemLogin = (await $.env.get('USER').catch(() => undefined)) ?? ''
    const lerDensidade = async (): Promise<void> => {
      if (home === undefined) return
      try {
        const cfg = JSON.parse(String(await $.fs.read(`${home}${ARQUIVO_DENSIDADE}`))) as { densidade?: unknown; brilho?: unknown }
        if (typeof cfg.densidade === 'string' && cfg.densidade in DENSIDADES) trocarDensidade(cfg.densidade as Densidade)
        if (typeof cfg.brilho === 'number' && cfg.brilho >= 10 && cfg.brilho <= 100 && Math.abs(cfg.brilho / 100 - brilho) > 0.001) trocarBrilho(cfg.brilho / 100)
      } catch { /* sem o arquivo: fica a padrao */ }
    }
    await lerDensidade()
    $.clock.every(5000, () => { void lerDensidade() })
    await $.command.register({ name: 'chuva', description: 'Chuva da Matrix: densidade (densa, media, leve) e tom (clara, normal, escura ou brilho 10-100)', argumentHint: '[densa|media|leve] [clara|normal|escura|brilho N]' })
    const lerFrases = async (): Promise<void> => {
      if (home === undefined) return
      try {
        const cfg = JSON.parse(String(await $.fs.read(`${home}/.claude/settings.json`))) as { spinnerVerbs?: { verbs?: unknown } }
        const v = cfg.spinnerVerbs?.verbs
        const nova = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []
        if (nova.join('\n') !== frases.join('\n')) { frases = nova; tirar = criarBaralho(frases) }
      } catch { /* sem a lista, o Claude Code usa a palavra dele */ }
    }
    await lerFrases()
    const tmpdir = (await $.env.get('XDG_RUNTIME_DIR')) ?? '/tmp'
    const quem = (await $.env.get('USER')) ?? ''
    const lerGeometria = async (): Promise<void> => {
      try {
        const [cols, w, esq, linhas, wmin, maxw] = String(await $.fs.read(`${tmpdir}/statusline-geometria-${quem}`)).trim().split(/\s+/).map(Number)
        geometria = [cols, w, esq, linhas].every(v => Number.isFinite(v))
          ? { cols: cols ?? 0, w: w ?? 0, esq: esq ?? 0, linhas: linhas ?? 5, wmin: Number.isFinite(wmin) ? wmin : undefined, maxw: Number.isFinite(maxw) ? maxw : undefined }
          : undefined
      } catch { geometria = undefined }
      aplicarBuraco()
    }
    await lerGeometria()
    $.clock.every(2000, () => { void lerGeometria() })
    $.clock.every(60_000, () => { void lerFrases() })
    $.clock.every(TROCA_FRASE_MS, () => { void update($, tique, n => n + 1).catch(() => undefined) })
    // caixa de digitacao: repinta para o caractere da chuva trocar (a tecla seguinte apaga a pintura; o prompt.change repinta)
    $.clock.every(CAIXA_GLIFO_MS, () => {
      glifoCaixa = (glifoCaixa + 1 + Math.floor(Math.random() * 7)) % 100000
      void $.prompt.read().then(box => box.text === '' ? undefined : $.prompt.paint({ text: box.text, decorations: pinturaDaCaixa(box.text, glifoCaixa) })).catch(() => undefined)
    })
    $.clock.every(5000, () => { void lerCaracteres() })
    $.clock.every(QUADRO_MS, () => {
      for (const [id, l] of lugares) {
        if (l.ocupado || l.parado) continue
        const agora = Date.now()
        if (agora - l.ultimo < l.intervalo) continue
        const dt = Math.min(0.1, Math.max(0, (agora - l.ultimo) / 1000)) // tempo real desde o ultimo quadro
        l.ultimo = agora
        avancar(l.chuva, dt * l.chuva.ritmo)
        if (l.key === 'chuva-fundo' && Math.random() < dt / MENSAGEM_A_CADA_S) void plantarMensagem(l.chuva, sortearMensagem())
        l.ocupado = true
        const recusou = (): void => { l.recusas++; if (l.recusas > 30) lugares.delete(id) } // desmontado: para de animar
        $.ui.blit({ requestId: l.requestId, key: l.key, cells: codificar(l.chuva) })
          .then(r => { if ('deny' in r && r.deny) recusou(); else l.recusas = 0 })
          .catch(recusou)
          .finally(() => { l.ocupado = false })
      }
    })
    return next(e)
  })

  // Topo da sessao: chuva + uma linha com versao, modelo, plano e pasta
  on('ui.render', { component: 'Welcome' }, async ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const p = e.props
    let login = ''
    try { login = (await $.env.get('USER')) ?? '' } catch { login = '' } // sem a variavel, sai sem o nome
    const operador = login !== '' ? `  ·  operador ${login}` : '' // o login como esta (ex.: neo.anderson)
    // sem chuva propria: a chuva atras do cabecalho e a do fundo (um plano so)
    return (
      <Box flexDirection="column">
        <Text color="claude" bold>{`  ZION ONLINE${operador}  ·  Claude Code v${p.version}`}</Text>
        <Text color="inactive">{`  ${p.model}  ·  ${p.plan}  ·  ${p.cwd}`}</Text>
      </Box>
    )
  })


  // Linha do modo em portugues; o nome do modo na cor dele, o resto apagado como o original
  on('ui.render', { component: 'PromptHint' }, ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)
    const original = e.props.hint
    const t = traduzirDica(original)
    if (t === original) return next(e)
    const m = MODO_RE.exec(t)
    if (m === null) return next({ ...e, props: { ...e.props, hint: t } })
    const { Box, Text } = $.ui.resolve(e)
    const [, antes = '', simbolo = '', modo = '', depois = ''] = m
    return (
      <Box>
        {antes !== '' ? <Text dimColor>{antes}</Text> : null}
        <Text color={COR_DO_MODO[modo] ?? 'warning'}>{`${simbolo}${modo}`}</Text>
        {depois !== '' ? <Text dimColor>{depois}</Text> : null}
      </Box>
    )
  })

  // Chuva atras da janela inteira (tela cheia): plano de fundo; o texto fica num "balao" sem chuva
  on('ui.render', { component: 'Underlay' }, ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)
    const { Box, Raster } = $.ui.resolve(e)
    const cols = Math.max(10, Math.min(512, e.props.columns))
    const rows = Math.max(1, Math.min(256, e.props.rows))
    const l = lugar(e.requestId, 'chuva-fundo', cols, rows, 0.93, FUNDO_MS, 0.35, brilho, densidade)
    ritmoAtual = e.props.isWorking ? RITMO.trabalhando : RITMO.parado // acelera enquanto o Claude trabalha
    l.chuva.ritmo = ritmoAtual
    aplicarBuraco()
    return (
      <Box>
        <Box position="absolute" top={0} left={0}>
          <Raster key="chuva-fundo" columns={cols} rows={rows} cells={codificar(l.chuva)} />
        </Box>
      </Box>
    )
  })

  // Frase do "pensando": troca no comeco de cada resposta e a cada 30 s, sem repetir
  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    if (e.props.message !== null) return next(e) // um estado especial (ex.: aguardando) fala por si
    const t = await read($, tique)
    const chave = `${e.props.word}|${t}`
    if (chave !== chaveFrase) { chaveFrase = chave; fraseAtual = tirar() }
    if (fraseAtual === undefined) return next(e)
    return next({ ...e, props: { ...e.props, word: fraseAtual } })
  })

  // As mensagens que a pessoa digita (no terminal ou pelo celular/web) numa cor propria; o resto
  // (avisos de tarefa, mensagens de outros agentes) continua com o desenho do Claude Code
  on('ui.render', { component: 'UserMessage' }, ($, e, next) => {
    if (e.surface !== 'terminal') return next(e)
    const k = e.props.origin.kind
    if (k !== 'composer' && k !== 'bridge') return next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="row" marginTop={1} backgroundColor="userMessageBackground" paddingRight={1}>
        <Text color="inactive">{'❯ '}</Text>
        <Box flexDirection="column" flexShrink={1}>
          <Text color={COR_MINHAS_MENSAGENS}>{e.props.text}</Text>
        </Box>
      </Box>
    )
  })

  // Caixa de digitacao: pinta o texto a cada tecla (negrito, cor e o caractere da chuva antes)
  on('prompt.change', async ($, e, next) => {
    const r = await next(e)
    if (e.text !== '') void $.prompt.paint({ text: e.text, decorations: pinturaDaCaixa(e.text, glifoCaixa) }).catch(() => undefined)
    return r
  })

  // Frase da Matrix no lugar do exemplo cinza da caixa vazia (uma por sessao)
  on('ui.render', { component: 'Placeholder' }, ($, e, next) =>
    next({ ...e, props: { ...e.props, text: fraseCaixaVazia(e.props.sessionId) } }))

  // /chuva [densa|media|leve] [clara|normal|escura|brilho N]: mostra ou troca a chuva de fundo (vale na hora e fica gravada)
  on('command.run', { command: 'chuva' }, async ($, e) => {
    const atual = (): string => `densidade ${densidade}, brilho ${Math.round(brilho * 100)}%`
    const ajuda = 'Use /chuva densa|media|leve para a quantidade e /chuva clara|normal|escura ou /chuva brilho 10-100 para o tom (pode juntar: /chuva densa escura).'
    if (e.args.trim() === '') return { text: `Chuva de fundo: ${atual()}. ${ajuda}` }
    const r = lerComandoChuva(e.args)
    if (r.erro !== undefined || (r.densidade === undefined && r.brilho === undefined)) return { text: `Comando nao reconhecido (${r.erro ?? e.args.trim()}). ${ajuda}` }
    if (r.densidade !== undefined) trocarDensidade(r.densidade)
    if (r.brilho !== undefined) trocarBrilho(r.brilho)
    if (casa !== undefined) await $.fs.write(`${casa}${ARQUIVO_DENSIDADE}`, `${JSON.stringify({ densidade, brilho: Math.round(brilho * 100) })}\n`).catch(() => undefined)
    return { text: `Chuva de fundo: ${atual()}.` }
  })
}
