#!/usr/bin/env python3
"""Gera o GIF animado da "chuva da Matrix" para fundo do Windows Terminal.

Loop perfeito (o ultimo quadro emenda no primeiro): cada coluna repete o seu ciclo
um numero inteiro de vezes dentro do loop, e os caracteres "tremem" com periodos que
dividem o loop. Visual igual ao da chuva do Claude Code: colunas espacadas, ponta quase
branca, rastro verde que apaga aos poucos, fundo preto. A transparencia fica a cargo do
Windows Terminal (backgroundImageOpacity).

uso: gerar-gif-chuva.py <saida.gif> [--largura 1280 --altura 720 --segundos 6 --fps 12 --fonte <arquivo.ttf|otf> --previa previa.png]
Precisa de Python 3 com Pillow e de uma fonte com katakana de meia largura (padrao: GNU Unifont, pacote fonts-unifont).
"""
import argparse
import math
import random

from PIL import Image, ImageDraw, ImageFont

FONTE = '/usr/share/fonts/opentype/unifont/unifont_jp.otf'  # tem katakana de meia largura
GLIFOS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ012345789Z:'
NIVEIS = 48  # tons de verde na paleta


def paleta():
    p = [0, 0, 0]  # 0 = fundo preto
    for i in range(1, NIVEIS + 1):  # 1..NIVEIS = verde do apagado ao neon
        b = i / NIVEIS
        p += [0, round(35 + 220 * b), round(10 + 55 * b)]
    p += [200, 255, 200]  # NIVEIS+1 = ponta da gota, quase branca
    p += [0, 0, 0] * (256 - len(p) // 3)
    return p


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('saida')
    ap.add_argument('--largura', type=int, default=1280)
    ap.add_argument('--altura', type=int, default=720)
    ap.add_argument('--segundos', type=float, default=6)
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

    colunas = []
    for x in range(0, cols, 2):  # uma coluna vazia entre duas de chuva
        L = rows + rnd.randint(12, 45)           # ciclo da coluna (altura + pausa), em fileiras
        k = rnd.choice([1, 1, 2])                # quantas voltas no loop (1 = ~10 fileiras/s, 2 = ~20)
        colunas.append({
            'x': x, 'L': L, 'v': k * L / T, 'fase': rnd.uniform(0, L),
            'rastro': rnd.randint(8, 18),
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
                if dist < 1:
                    cor = NIVEIS + 1
                else:
                    cor = max(1, round(NIVEIS * (1 - dist / c['rastro']) ** 1.4))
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
    print(f'{a.saida}: {T} quadros de {dur} ms ({a.segundos:g} s em loop), {a.largura}x{a.altura}, '
          f'{len(colunas)} colunas de chuva, {acesas:.1%} dos pixels acesos no 1o quadro')


if __name__ == '__main__':
    main()
