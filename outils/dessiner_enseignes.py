#!/usr/bin/env python3
"""
Dessine en pixel art les enseignes des commerces, dans assets/textures/fairy/enseigne_nom_<id>.png.

  python3 outils/dessiner_enseignes.py                      les enseignes du jeu
  python3 outils/dessiner_enseignes.py <style> <dossier>    un autre style, ailleurs, pour comparer
  (styles : planche, medaillon, fer, ecusson, corde)

Les noms viennent de content/fairy/*.json, les objets des images du décor. Un pixel du dessin = 2 pixels de l'image, 32 par unité du jeu.
"""
import json
import math
import random
import sys
from pathlib import Path

from PIL import Image

RACINE = Path(__file__).resolve().parent.parent
TEXTURES = RACINE / 'assets/textures/fairy'
CONTOUR = '#24140f'
OR = ['#5a3208', '#9a5c14', '#d8941e', '#f6c63a', '#fff0a0']
BOIS = ['#2e1810', '#4e2a18', '#74421f', '#96602e', '#b98044', '#d8a666']
FER = ['#14161c', '#262a34', '#3e4452', '#626a7c', '#98a2b4']

# Deux commerces d'une même ville n'ont jamais le même style ; une petite maison a une petite enseigne.
# id : style, fichier, clé du nom, couleurs du champ (sombre, moyen, clair), objets [image, rectangle ou None, hauteur, dx, dy]
COMMERCES = {
    'auberge': ('fer', 'shirotsume', 'enseigneAuberge', ['#163a26', '#1f5a38', '#2f7d4c'], [('chope_biere', None, 19, 0, 0)]),
    'vetements': ('planche', 'shirotsume', 'enseigneVetements', ['#38164a', '#5a2672', '#7c3c98'], [('vetement_robe', (0, 28, 168, 187), 24, 0, 0)]),
    'equipement': ('ecusson', 'ville', 'enseigneEquipement', ['#4a1216', '#7a1e20', '#a63430'], [('arme_hache', None, 24, -9, 0), ('arme_epee', None, 26, 9, 0), ('arme_bouclier', None, 17, 0, 1)]),
    'magie': ('medaillon', 'hargeon', 'enseigneMagie', ['#1c1a52', '#322c86', '#4e48b4'], [('boule_cristal', (42, 0, 92, 98), 23, 0, 0)]),
    'restaurant': ('planche', 'hargeon', 'enseigneRestaurant', ['#12305c', '#1e4c8c', '#3470ba'], [('goeland', None, 19, 0, 0)]),
    'cabane': ('corde', 'hargeon', 'enseigneCabane', ['#0e3c44', '#165c64', '#24828a'], [('poisson', None, 15, 0, 0)]),
    'port': ('planche', 'hargeon', 'enseignePort', ['#12305c', '#1e4c8c', '#3470ba'], [('ancre', None, 25, 0, 0)]),
}

LETTRES = {
    'A': '..###..|..###..|.##.##.|.##.##.|.##.##.|#######|##...##|##...##|###.###',
    'B': '######.|.##..##|.##..##|.##..##|.#####.|.##..##|.##..##|.##..##|######.',
    'C': '..####.|.##..##|##....#|##.....|##.....|##.....|##....#|.##..##|..####.',
    'D': '#####..|.##.##.|.##..##|.##..##|.##..##|.##..##|.##..##|.##.##.|#####..',
    'E': '#######|.##..##|.##...#|.##.#..|.####..|.##.#..|.##...#|.##..##|#######',
    'F': '#######|.##..##|.##...#|.##.#..|.####..|.##.#..|.##....|.##....|####...',
    'G': '..####.|.##..##|##....#|##.....|##.####|##...##|##...##|.##..##|..#####',
    'H': '###.###|##...##|##...##|##...##|#######|##...##|##...##|##...##|###.###',
    'I': '####|.##.|.##.|.##.|.##.|.##.|.##.|.##.|####',
    'J': '..####|...##.|...##.|...##.|...##.|...##.|##.##.|##.##.|.###..',
    'K': '###.###|.##.##.|.##.##.|.####..|.###...|.####..|.##.##.|.##.##.|###.###',
    'L': '####...|.##....|.##....|.##....|.##....|.##....|.##...#|.##..##|#######',
    'M': '##.....##|###...###|####.####|##.###.##|##..#..##|##.....##|##.....##|##.....##|###...###',
    'N': '###..###|.###..#.|.####.#.|.#.##.#.|.#.####.|.#..###.|.#...##.|.#...##.|###...#.',
    'O': '..###..|.##.##.|##...##|##...##|##...##|##...##|##...##|.##.##.|..###..',
    'P': '######.|.##..##|.##..##|.##..##|.#####.|.##....|.##....|.##....|####...',
    'Q': '..###..|.##.##.|##...##|##...##|##...##|##.#.##|##.####|.##.##.|..###.#',
    'R': '######.|.##..##|.##..##|.##..##|.#####.|.####..|.##.##.|.##..##|####.##',
    'S': '.####.|##..##|##...#|###...|.####.|...###|#...##|##..##|.####.',
    'T': '########|#..##..#|...##...|...##...|...##...|...##...|...##...|...##...|..####..',
    'U': '###.###|##...##|##...##|##...##|##...##|##...##|##...##|.##.##.|..###..',
    'V': '###.###|##...##|##...##|##...##|.##.##.|.##.##.|.##.##.|..###..|...#...',
    'X': '##..##|##..##|.####.|..##..|..##..|..##..|.####.|##..##|##..##',
    'Y': '##..##|##..##|##..##|.####.|..##..|..##..|..##..|..##..|.####.',
    'Z': '######|#...##|...##.|...##.|..##..|.##...|.##...|##...#|######',
    '&': '..###...|.##.##..|.##.##..|..###...|.###..##|##.####.|##..##..|##.####.|.###..##',
    ' ': '...|...|...|...|...|...|...|...|...',
}
ACCENTS = {'É': ('E', '....##.|..##...'), 'È': ('E', '.##....|...##..'), 'Ê': ('E', '...#...|..#.#..'), 'À': ('A', '.##....|...##..'), 'Ô': ('O', '...#...|..#.#..')}

GOELAND = """
..ab......................ab..
.abbc....................cbba.
.abbbc..................cbbba.
..abbbbc...............cbbbb..
...abbbbbc....www.....cbbba...
....abbbbbbc.wwwww..cbbbbb....
.....abbbbbbbwwkwwooobbbb.....
......aabbbbbwwwwwoobbbba.....
........aabbbbwwwwbbbbaa......
..........abbwwwwwbba.........
...........wwwwwwwg...........
..........wwwwwwwg............
.........gwwwwwwg.............
........gggwwgg...............
.......aagg.o.o...............
......aa....o.o...............
"""
POISSON = """
..........tttt...............
........ttssstt..............
a.....ttssssssssstt..........
ta..ttsscsscsscsssshhtt......
tta.tsscsscsscsscssghhhtt....
.ttttssscsscsscssssghkkhht...
.tsttscsscsscsscsssghkkhhht..
.tttttssscsscsscssssghhhhht..
tta.twwwwcsscsscsswwghhhtt...
ta..ttwwwwwwwwwwwwwwwwhrt....
a.....ttwwwwwwwwwwwwtt.......
........tttwwwttttt..........
.........tsst................
..........tt.................
"""
COULEURS = {
    'goeland': {'a': '#50586a', 'b': '#aab4c4', 'c': '#d8e0ea', 'w': '#ffffff', 'g': '#b8c4d4', 'k': '#1a1a24', 'o': '#f6a020'},
    'poisson': {'t': '#1c5a78', 's': '#3a96b4', 'c': '#74cade', 'w': '#e8f4ee', 'h': '#58b0c6', 'g': '#1c5a78', 'k': '#101820', 'r': '#e07068', 'a': '#2e7a98'},
}


def rvb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) + (255,)


class Dessin:
    def __init__(self, l, h):
        self.im = Image.new('RGBA', (l, h), (0, 0, 0, 0))
        self.l, self.h = l, h

    def p(self, x, y, c):
        if 0 <= x < self.l and 0 <= y < self.h:
            self.im.putpixel((int(x), int(y)), rvb(c))

    def r(self, x, y, l, h, c):
        for j in range(int(y), int(y + h)):
            for i in range(int(x), int(x + l)):
                self.p(i, j, c)

    def contour(self, couleur=CONTOUR):
        plein = {(x, y) for x in range(self.l) for y in range(self.h) if self.im.getpixel((x, y))[3]}
        for x in range(self.l):
            for y in range(self.h):
                if (x, y) not in plein and any((x + a, y + b) in plein for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    self.p(x, y, couleur)

    def coller(self, im, x, y):
        self.im.alpha_composite(im, (int(x), int(y)))


def objet(nom, rect, hauteur):
    """Un objet du jeu réduit au grain de l'enseigne : pixels francs, contour sombre."""
    if nom in COULEURS:
        lignes = (GOELAND if nom == 'goeland' else POISSON).strip('\n').split('\n')
        d = Dessin(max(map(len, lignes)) + 2, len(lignes) + 2)
        for y, ligne in enumerate(lignes):
            for x, c in enumerate(ligne):
                if c != '.':
                    d.p(x + 1, y + 1, COULEURS[nom][c])
        d.contour()
        return d.im if hauteur < 21 else d.im.resize((round(d.l * 1.5), round(d.h * 1.5)), Image.NEAREST)
    im = Image.open(TEXTURES / f'{nom}.png').convert('RGBA')
    if rect:
        x, y, l, h = rect
        im = im.crop((x, y, x + l, y + h))
    im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 128 else 0).getbbox())
    im = im.resize((max(1, round(im.width * hauteur / im.height)), hauteur), Image.BOX)
    im.putalpha(im.getchannel('A').point(lambda a: 255 if a > 120 else 0))
    d = Dessin(im.width + 2, im.height + 2)
    d.im.paste(im, (1, 1), im)
    d.contour()
    return d.im


def objets(liste):
    faits = [(objet(n, r, h), dx, dy) for n, r, h, dx, dy in liste]
    l, h = max(i.width + 2 * abs(dx) for i, dx, _ in faits), max(i.height for i, *_ in faits)
    im = Image.new('RGBA', (l + 4, h + 4), (0, 0, 0, 0))
    for i, dx, dy in faits:
        im.alpha_composite(i, ((im.width - i.width) // 2 + dx, (im.height - i.height) // 2 + dy))
    return im.crop(im.getbbox())


def largeur(ligne):
    return sum(len(LETTRES[ACCENTS.get(c, (c,))[0]].split('|')[0]) + 1 for c in ligne) - 1


def ecrire(d, ligne, x, y, teintes=OR, ombre='#1c0c08'):
    """Capitales à empattements, dorées du haut vers le bas, avec leur ombre."""
    points = []
    for c in ligne:
        base, accent = ACCENTS.get(c, (c, None))
        rangs = LETTRES[base].split('|')
        for j, rang in enumerate(rangs):
            points += [(x + i, y + j, j) for i, v in enumerate(rang) if v == '#']
        if accent:
            points += [(x + i, y - 3 + j, 0) for j, rang in enumerate(accent.split('|')) for i, v in enumerate(rang) if v == '#']
        x += len(rangs[0]) + 1
    for px, py, _ in points:
        d.p(px + 1, py + 1, ombre)
    for px, py, j in points:
        d.p(px, py, teintes[4 if j < 3 else 3 if j < 7 else 2])


def couper(nom):
    """Un nom long tient sur deux lignes, de longueurs proches."""
    nom = nom.upper()
    mots = nom.split(' ')
    if len(mots) == 1:
        return [nom]
    return min(([' '.join(mots[:k]), ' '.join(mots[k:])] for k in range(1, len(mots))), key=lambda c: max(map(largeur, c)))


def planches(d, x, y, l, h, graine=1, rangs=3):
    """Des planches vieillies : veines, nœuds, joints sombres, arête claire."""
    a = random.Random(graine)
    haut = h // rangs
    for k in range(rangs):
        y0, hh = y + k * haut, haut if k < rangs - 1 else h - haut * (rangs - 1)
        ton = a.choice([2, 2, 3])
        for j in range(hh):
            t = 4 if j == 0 else 1 if j == hh - 1 else ton
            d.r(x, y0 + j, l, 1, BOIS[t])
        for _ in range(l // 5):
            vx, vy, vl = x + a.randrange(l - 4), y0 + a.randrange(1, max(2, hh - 1)), a.randrange(4, 14)
            d.r(vx, vy, min(vl, x + l - vx), 1, BOIS[a.choice([ton - 1, ton + 1])])


def clou(d, x, y):
    for a, b, c in [(0, 0, 4), (1, 0, 3), (0, 1, 2), (1, 1, 1)]:
        d.p(x + a, y + b, FER[c])


def disque(d, cx, cy, r, champ, bord=OR):
    for y in range(-r, r + 1):
        for x in range(-r, r + 1):
            q = math.hypot(x, y)
            if q > r + 0.3:
                continue
            lum = (-x - y) / max(1, r)
            if q > r - 3:
                k = 3 if lum > 0.5 else 2 if lum > -0.6 else 1
                d.p(cx + x, cy + y, bord[k + 1 if r - 2.2 < q < r - 0.8 else k])
            elif q > r - 4:
                d.p(cx + x, cy + y, CONTOUR)
            else:
                d.p(cx + x, cy + y, champ[2 if lum > 0.55 else 1 if lum > -0.5 else 0])


def chaine(d, x, y1, y2):
    for y in range(y1, y2):
        if (y - y1) % 4 < 2:
            d.p(x, y, FER[3]); d.p(x + 1, y, FER[1])
        else:
            d.p(x - 1, y, FER[3]); d.p(x + 2, y, FER[2])


def volute(d, cx, cy, r, sens, tours=1.6):
    """Un fer forgé enroulé en escargot."""
    for k in range(int(60 * tours)):
        a = k / 60 * 2 * math.pi
        q = r * (1 - k / (60 * tours) * 0.8)
        x, y = cx + sens * math.cos(a) * q, cy - math.sin(a) * q
        d.p(round(x), round(y), FER[3])
        if d.im.getpixel((min(d.l - 1, max(0, round(x))), min(d.h - 1, round(y) + 1)))[3] == 0:
            d.p(round(x), round(y) + 1, FER[1])


def planche(nom, champ, objs):
    """Une planche sculptée, le nom en lettres dorées, l'objet du magasin dans un médaillon à gauche."""
    lignes = couper(nom)
    lt = max(map(largeur, lignes))
    h = 27 if len(lignes) == 1 else 34
    L, H = lt + 56, h + 17
    d = Dessin(L, H)
    x0, y0, l = 16, 9, L - 18
    planches(d, x0, y0, l, h, len(nom))
    # Le champ peint, dans un cadre doré.
    d.r(x0 + 3, y0 + 3, l - 6, h - 6, OR[1])
    d.r(x0 + 3, y0 + 3, l - 6, 1, OR[3])
    d.r(x0 + 4, y0 + 4, l - 8, h - 8, champ[1])
    d.r(x0 + 4, y0 + 4, l - 8, 2, champ[0])
    d.r(x0 + 4, y0 + h - 6, l - 8, 2, champ[2])
    # Bout droit chantourné, un fleuron doré au-dessus et une frise sous la planche.
    for k, (a, b) in enumerate([(0, 5), (1, 3), (2, 2), (3, 1), (4, 1)]):
        for yy in (y0 + a, y0 + h - 1 - a):
            for i in range(b):
                d.im.putpixel((L - 3 - i, yy), (0, 0, 0, 0))
    mx = x0 + (l + 20) // 2
    for k in range(-15, 16):
        hh = round(6 * math.cos(k / 15 * math.pi / 2) ** 0.7)
        for j in range(hh):
            d.p(mx + k, y0 - 1 - j, BOIS[4 if j == hh - 1 else 2 if abs(k) < 13 else 1])
    for a, b, c in [(0, -2, 4), (0, -1, 4), (0, 0, 3), (-1, 0, 4), (1, 0, 3), (-2, -1, 3), (2, -1, 2), (0, 1, 2), (-4, 0, 3), (4, 0, 2), (-3, 1, 3), (3, 1, 2)]:
        d.p(mx + a, y0 - 3 + b, OR[c])
    for k in range(x0 + 24, L - 8, 6):
        d.r(k, y0 + h, 4, 2, BOIS[3])
        d.r(k + 1, y0 + h + 2, 2, 1, BOIS[2])
    for y in (y0 + 1, y0 + h - 3):
        clou(d, x0 + 24, y); clou(d, L - 10, y)
    my = y0 + h // 2
    disque(d, 20, my, 18, champ)
    d.contour()
    im = objets(objs)
    d.coller(im, 20 - im.width // 2, my + 1 - im.height // 2)
    y = y0 + (h - 9) // 2 + 1 if len(lignes) == 1 else y0 + 7
    for k, ligne in enumerate(lignes):
        ecrire(d, ligne, 43 + (lt - largeur(ligne)) // 2, y + k * 12)
    return d


def medaillon(nom, champ, objs):
    """Sans texte : l'objet du magasin en grand, dans une couronne dorée et feuillue. Pour une petite façade."""
    d = Dessin(52, 48)
    planches(d, 2, 13, 48, 20, 3)
    for x in (4, 46):
        clou(d, x, 16); clou(d, x, 28)
    disque(d, 26, 23, 21, champ)
    for s in (-1, 1):
        for k in range(8):
            a = math.radians(-58 + k * 16)
            x, y = 26 + s * math.cos(a) * 20, 23 + math.sin(a) * 20
            for i, j, c in [(0, 0, '#5aa03c'), (1, 0, '#3a7a2c'), (0, 1, '#2a5a24'), (0, -1, '#8ac858'), (s, -1, '#5aa03c')]:
                d.p(round(x) + i, round(y) + j, c)
    d.contour()
    im = objets([(n, r, round(h * 1.25), dx, dy) for n, r, h, dx, dy in objs])
    d.coller(im, 26 - im.width // 2, 23 - im.height // 2)
    return d


def fer(nom, champ, objs):
    """Une ardoise cerclée de fer, pendue sous une tringle à volutes : l'objet à gauche, le nom à la craie."""
    lignes = couper(nom)
    lt = max(map(largeur, lignes))
    im = objets(objs)
    L, h = lt + im.width + 44, max(im.height + 3, 13 + 12 * len(lignes))
    d = Dessin(L, h + 10)
    for s, x in ((1, 5), (-1, L - 6)):
        volute(d, x, 6, 5, s)
    d.r(5, 1, L - 10, 2, FER[2]); d.r(5, 1, L - 10, 1, FER[4])
    for x in (18, L - 20):
        chaine(d, x, 3, 8)
    x0, l = 11, L - 22
    d.r(x0, 7, l, h, FER[1])
    d.r(x0, 7, l, 1, FER[4]); d.r(x0, 7, 1, h, FER[3])
    d.r(x0 + 2, 9, l - 4, h - 4, '#2c3440'); d.r(x0 + 2, 9, l - 4, 1, '#1c222c')
    a = random.Random(4)
    for _ in range(30):
        d.r(a.randrange(x0 + 3, x0 + l - 8), a.randrange(10, h + 4), a.randrange(2, 5), 1, '#353e4c')
    for x in (x0 + 1, x0 + l - 3):
        for y in (8, h + 4):
            clou(d, x, y)
    d.contour()
    d.coller(im, x0 + 5, 7 + (h - im.height) // 2)
    tx = x0 + im.width + 10
    for k, ligne in enumerate(lignes):
        ecrire(d, ligne, tx + (lt - largeur(ligne)) // 2, 7 + (h - 9 - 12 * (len(lignes) - 1)) // 2 + 1 + k * 12, ['#8a8270', '#b8ae98', '#dcd2b8', '#f4ecd6', '#ffffff'], '#12161c')
    return d


def ecusson(nom, champ, objs):
    """Une ardoise étroite et haute, l'objet au-dessus du nom : elle tient entre deux fenêtres."""
    nom = nom.upper()
    im = objets(objs)
    L, h = largeur(nom) + 18, im.height + 22
    d = Dessin(L, h + 2)
    d.r(1, 1, L - 2, h, FER[1])
    d.r(1, 1, L - 2, 1, FER[4]); d.r(1, 1, 1, h, FER[3])
    d.r(3, 3, L - 6, h - 4, champ[0])
    d.r(3, h - 17, L - 6, 1, OR[2]); d.r(3, h - 16, L - 6, h - (h - 16) - 1, '#2c3440')
    for s, x in ((1, 11), (-1, L - 12)):
        volute(d, x, 13, 6, s)
        volute(d, x + s * 7, 21, 4, -s)
    for x in (2, L - 4):
        for y in (2, h - 1):
            clou(d, x, y)
    for x in range(L):  # coins du haut coupés en arrondi
        for y in range(6):
            if min(x, L - 1 - x) + y < 5:
                d.im.putpixel((x, y), (0, 0, 0, 0))
    d.contour()
    d.coller(im, (L - im.width) // 2, 3)
    ecrire(d, nom, 9, h - 12, ['#8a8270', '#b8ae98', '#dcd2b8', '#f4ecd6', '#ffffff'], '#12161c')
    return d


def corde(nom, champ, objs):
    """Une planche de bois flotté aux bouts cassés, tenue par deux cordages : longue et basse, elle tient sous l'avant-toit d'une cabane."""
    lignes = [nom.upper()]
    lt = max(map(largeur, lignes))
    im = objets(objs)
    L, h = lt + im.width + 32, 20
    d = Dessin(L, h + 2)
    planches(d, 1, 1, L - 2, h, 7, 3)
    a = random.Random(2)
    for y in range(1, h + 1):  # bouts cassés
        for i in range(a.choice([0, 1, 1, 2, 3])):
            d.im.putpixel((1 + i, y), (0, 0, 0, 0))
        for i in range(a.choice([0, 1, 1, 2, 3])):
            d.im.putpixel((L - 2 - i, y), (0, 0, 0, 0))
    for x in (6, L - 10):
        for y in range(0, h + 2):
            for i in range(4):
                d.p(x + i, y, ['#8a6a3c', '#c8a468', '#f0d8a0'][(i + y) % 3])
    d.contour()
    d.coller(im, 12, 1 + (h - im.height) // 2)
    for k, ligne in enumerate(lignes):
        ecrire(d, ligne, 15 + im.width + (lt - largeur(ligne)) // 2, 7 + k * 12, ['#8a8270', '#b8ae98', '#dcd2b8', '#f4ecd6', '#ffffff'])
    return d


STYLES = {'planche': planche, 'medaillon': medaillon, 'fer': fer, 'ecusson': ecusson, 'corde': corde}

if __name__ == '__main__':
    impose = sys.argv[1] if len(sys.argv) > 1 else None
    sortie = Path(sys.argv[2]) if len(sys.argv) > 2 else TEXTURES
    for cle, (style, fichier, champ_nom, couleurs, objs) in COMMERCES.items():
        contenu = json.loads((RACINE / f'content/fairy/{fichier}.json').read_text())
        nom = contenu.get('textes', contenu).get(champ_nom)
        im = STYLES[impose or style](nom, couleurs, objs).im
        im.resize((im.width * 2, im.height * 2), Image.NEAREST).save(sortie / f'enseigne_nom_{cle}.png')
