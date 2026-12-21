#!/usr/bin/env python3
"""Gera o GIF animado da "chuva da Matrix" para fundo do Windows Terminal.

Loop perfeito (o ultimo quadro emenda no primeiro): cada coluna repete o seu ciclo
um numero inteiro de vezes dentro do loop, e os caracteres "tremem" com periodos que
dividem o loop. Mesmo modelo da chuva do Claude Code (mod chuva-matrix, densidade "media"):
colunas espacadas, duas camadas (perto: viva e rapida, ponta quase branca com brilho de
cometa logo atras; longe: apagada, lenta e curta), rastro que apaga pela distancia ate a
ponta, fundo preto. A transparencia fica a cargo do Windows Terminal (backgroundImageOpacity).

uso: gerar-gif-chuva.py <saida.gif> [--densidade densa|media|leve --largura 1280 --altura 720 --segundos 12 --fps 12 --fonte <arquivo.ttf|otf> --previa previa.png]
Precisa de Python 3 com Pillow e de uma fonte com katakana de meia largura (padrao: GNU Unifont, pacote fonts-unifont).
"""
import argparse
import math
import random

from PIL import Image, ImageDraw, ImageFont

FONTE = '/usr/share/fonts/opentype/unifont/unifont_jp.otf'  # tem katakana de meia largura
GLIFOS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ012345789Z:'
NIVEIS = 48  # tons de verde na paleta
PROF_LONGE = 0.42  # brilho da camada distante (igual ao mod)
DENSIDADES = {  # pausa extra apos a altura (fileiras) e comprimento do fio perto/longe
    'densa': {'extra': (4, 20), 'perto': (10, 22), 'longe': (6, 12)},
    'media': {'extra': (12, 45), 'perto': (8, 18), 'longe': (5, 10)},
    'leve': {'extra': (30, 90), 'perto': (8, 18), 'longe': (5, 10)},
}


def paleta():
    p = [0, 0, 0]  # 0 = fundo preto
    for i in range(1, NIVEIS + 1):  # 1..NIVEIS = verde do apagado ao neon
        b = i / NIVEIS
        p += [0, round(35 + 220 * b), round(10 + 55 * b)]
    p += [200, 255, 200]  # NIVEIS+1 = ponta da gota, quase branca
    p += [157, 255, 176]  # NIVEIS+2 = brilho de cometa logo atras da ponta
    p += [0, 0, 0] * (256 - len(p) // 3)
    return p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('saida')
    ap.add_argument('--largura', type=int, default=1280)
    ap.add_argument('--altura', type=int, default=720)
    ap.add_argument('--segundos', type=float, default=12)
    ap.add_argument('--densidade', choices=sorted(DENSIDADES), default='media')
    ap.add_argument('--fps', type=int, default=12)
    ap.add_argument('--celula', type=int, default=16)
    ap.add_argument('--semente', type=int, default=1999)
    ap.add_argument('--previa')
    ap.add_argument('--fonte', default=FONTE, help='fonte com katakana (padrao: GNU Unifont japonesa)')
    a = ap.parse_args()

    rnd = random.Random(a.semente)
    T = round(a.segundos * a.fps)              # quadros do loop
    cel = a.celula
    cols, rows = a.largura // cel, a.altura // cel
    fonte = ImageFont.truetype(a.fonte, cel)
    PER = [p for p in range(4, T + 1) if T % p == 0]  # periodos do tremido que dividem o loop

    dens = DENSIDADES[a.densidade]
    colunas = []
    for x in range(0, cols, 2):  # uma coluna vazia entre duas de chuva
        longe = rnd.random() < 0.55                    # mais da metade ao fundo
        L = rows + rnd.randint(*dens['extra'])        # ciclo da coluna (altura + pausa), em fileiras
        k = 1 if longe else rnd.choice([2, 2, 4])     # voltas no loop de 12 s: 1 = ~6 fileiras/s, 2 = ~12, 4 = ~24
        colunas.append({
            'x': x, 'L': L, 'v': k * L / T, 'fase': rnd.uniform(0, L), 'prof': PROF_LONGE if longe else 1.0,
            'rastro': rnd.randint(*(dens['longe'] if longe else dens['perto'])),
            'glifos': [[rnd.randrange(len(GLIFOS)) for _ in range(T)] for _ in range(rows)],
            'per': [rnd.choice(PER) for _ in range(rows)], 'off': [rnd.randrange(T) for _ in range(rows)],
        })

    quadros = []
    for t in range(T):
        img = Image.new('P', (a.largura, a.altura), 0)
        img.putpalette(paleta())
        d = ImageDraw.Draw(img)
        for c in colunas:
            cab = (c['fase'] + c['v'] * t) % c['L']
            for y in range(rows):
                dist = (cab - y) % c['L']          # quantas fileiras atras da ponta
                if dist >= c['rastro']:
                    continue
                b = (1.0 if dist < 1 else (1 - dist / c['rastro']) ** 1.4) * c['prof']
                if c['prof'] >= 1 and dist < 1:
                    cor = NIVEIS + 1                            # ponta quase branca
                elif c['prof'] >= 1 and dist < 2.5:
                    cor = NIVEIS + 2                            # cometa logo atras da ponta
                else:
                    if b < 0.04:
                        continue
                    cor = max(1, round(NIVEIS * b))
                passo = ((t + c['off'][y]) % T) // c['per'][y]
                g = GLIFOS[c['glifos'][y][passo % T]]
                d.text((c['x'] * cel, y * cel), g, font=fonte, fill=cor)
        quadros.append(img)

    dur = round(1000 / a.fps)
    quadros[0].save(a.saida, save_all=True, append_images=quadros[1:], duration=dur, loop=0, optimize=False, disposal=1)
    if a.previa:
        quadros[T // 2].convert('RGB').save(a.previa)
    dados = quadros[0].get_flattened_data() if hasattr(quadros[0], 'get_flattened_data') else quadros[0].getdata()
    acesas = sum(1 for px in dados if px) / (a.largura * a.altura)
    print(f'{a.saida}: densidade {a.densidade}, {T} quadros de {dur} ms ({a.segundos:g} s em loop), {a.largura}x{a.altura}, '
          f'{len(colunas)} colunas de chuva, {acesas:.1%} dos pixels acesos no 1o quadro')


if __name__ == '__main__':
    main()
