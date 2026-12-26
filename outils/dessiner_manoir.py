#!/usr/bin/env python3
"""
Dessine en pixel art les pierres sculptées du manoir (tours, fenêtres hautes, perron, blason) dans assets/textures/fairy/.

  python3 outils/dessiner_manoir.py

Un pixel du dessin = 2 pixels de l'image, 32 pixels de dessin par unité du jeu : le même grain que `facade_manoir`.
Une vraie image du même nom et de la même forme peut remplacer chacune de ces images.
"""
import math
import random
from pathlib import Path

from PIL import Image

SORTIE = Path(__file__).resolve().parent.parent / 'assets/textures/fairy'
# Du plus sombre au plus clair : la pierre dorée des angles et des encadrements de la façade.
PIERRE = ['#5a3a2a', '#8a6242', '#b88a5a', '#d6ac74', '#eac894', '#f8e2b4', '#fff3d2']
OR = ['#4a2a10', '#8a5216', '#c8861e', '#f0b830', '#ffe27a']
CONTOUR = '#3a2220'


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

    def pierre(self, x, y, l, h, t=4, boucle=False, hasard=None):
        """Un bloc taillé : arête claire en haut à gauche, sombre en bas à droite, quelques grains."""
        for j in range(h):
            for i in range(l):
                k = t
                if j == 0 or i == 0:
                    k = t + 1
                if j == h - 1 or i == l - 1:
                    k = t - 1
                if hasard and 0 < i < l - 1 and 0 < j < h - 1 and hasard.random() < 0.07:
                    k = t - 1
                self.p((x + i) % self.l if boucle else x + i, y + j, PIERRE[max(0, min(6, k))])

    def contour(self, couleur=CONTOUR):
        plein = {(x, y) for x in range(self.l) for y in range(self.h) if self.im.getpixel((x, y))[3]}
        for x in range(self.l):
            for y in range(self.h):
                if (x, y) not in plein and any((x + a, y + b) in plein for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    self.p(x, y, couleur)

    def sauver(self, nom):
        self.im.resize((self.l * 2, self.h * 2), Image.NEAREST).save(SORTIE / f'{nom}.png')


def mur():
    """Pierres de taille en rangs réguliers ; se répète sans raccord dans les deux sens."""
    d = Dessin(128, 96)
    h = random.Random(5)
    d.r(0, 0, 128, 96, PIERRE[2])
    for rang in range(8):
        coupes, x = [], (rang % 2) * 11
        while x < 128 + (rang % 2) * 11 - 12:
            l = h.choice([18, 21, 24])
            reste = 128 + (rang % 2) * 11 - x
            if reste - l < 14:
                l = reste
            coupes.append((x, l))
            x += l
        for x, l in coupes:
            d.pierre(x, rang * 12, l - 1, 11, h.choice([4, 4, 4, 5, 3]), True, h)
            if h.random() < 0.25:  # une petite fente
                fx, fy = x + h.randrange(4, l - 5), rang * 12 + h.randrange(3, 6)
                for k in range(4):
                    d.p((fx + k // 2) % 128, fy + k, PIERRE[2])
    d.sauver('manoir_pierre')


def moulure():
    """Bandeau sculpté qui fait le tour des tours : filet, denticules, filet."""
    d = Dessin(64, 12)
    for y, t in enumerate([6, 5, 4, 2, 1, 1, 1, 1, 2, 5, 4, 2]):
        d.r(0, y, 64, 1, PIERRE[t])
    for x in range(0, 64, 8):
        d.pierre(x + 1, 4, 5, 4, 4)
    d.sauver('manoir_moulure')


def fenetre():
    """Fenêtre haute en arc : claveaux, vitrail en losanges allumé, appui sur deux consoles."""
    L, H, cx, cy, R, r = 34, 58, 17, 17, 15.5, 10.5
    d = Dessin(L, H)
    for y in range(1, 50):
        for x in range(L):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            dist = math.hypot(dx, dy) if dy < 0 else abs(dx)
            if dist > R:
                continue
            if dist > r:
                if dy < 0:
                    a = math.degrees(math.atan2(-dy, dx)) % 26
                    joint = a < 3.5
                else:
                    joint = (y - cy) % 8 == 7
                t = 3 if dist > R - 1.2 or dist < r + 1.2 else 5
                if dx > 0 and t == 5:
                    t = 4
                d.p(x, y, PIERRE[2 if joint else t])
            elif dist > r - 1.4:
                d.p(x, y, '#2a1614')
            else:
                u, v = x - cx, y - 12
                lueur = math.hypot(dx / 9, (y - 34) / 20)
                c = ['#fff0a0', '#ffd35a', '#f5aa34', '#d87c22', '#a85418'][min(4, int(lueur * 3.6))]
                if (u + v) % 7 == 0 or (u - v + 1) % 7 == 0:
                    c = '#6a3418'
                if abs(dx) < 1.1 or y == 29:
                    c = '#3a1c14'
                if dy < 0 and dist > r - 3 or dx < -r + 2.6:
                    c = '#8a4418' if c != '#3a1c14' else c
                d.p(x, y, c)
    d.pierre(14, 0, 7, 8, 5)  # la clé
    d.pierre(0, 47, L, 5, 5)
    d.r(1, 52, L - 2, 1, PIERRE[1])
    for x in (4, L - 9):
        d.pierre(x, 52, 5, 4, 4)
        d.r(x + 1, 56, 3, 1, PIERRE[2])
    d.contour()
    d.sauver('manoir_fenetre')


def colonne():
    """Colonne cannelée, base moulurée et chapiteau à volutes ; enroulée autour d'une forme tournée."""
    d = Dessin(26, 92)
    cx = 13

    def anneau(y, demi, t):
        for x in range(-demi, demi):
            k = t + (1 if x < -demi * 0.2 else 0) - (1 if x > demi * 0.55 else 0)
            d.p(cx + x, y, PIERRE[max(0, min(6, k))])
    for y in range(16, 82):
        demi = 7 if y < 40 else 8
        for x in range(-demi, demi):
            creux = (x + 8) % 4
            d.p(cx + x, y, PIERRE[[3, 5, 6, 5][creux]] if y not in (17, 80) else PIERRE[2])
    for y, demi, t in [(0, 12, 6), (1, 12, 5), (2, 12, 3), (3, 11, 1), (14, 9, 5), (15, 9, 3), (81, 9, 5), (82, 10, 5), (83, 10, 3), (84, 9, 1), (85, 11, 5), (86, 11, 4), (87, 11, 2), (88, 12, 5), (89, 12, 4), (90, 12, 4), (91, 12, 2)]:
        anneau(y, demi, t)
    # Le chapiteau : une corbeille de feuilles et deux volutes dorées.
    for y in range(4, 14):
        demi = 11 - (y - 4) // 3
        for x in range(-demi, demi):
            feuille = (x + 20) % 5
            d.p(cx + x, y, PIERRE[[1, 4, 6, 5, 3][feuille] if y > 7 - (feuille == 2) else 2])
    for s in (-1, 1):
        x0 = cx + s * 8 - (s > 0)
        for a, b, c in [(0, 0, 4), (1, 0, 3), (0, 1, 3), (1, 1, 1), (-1, 0, 3), (-1, 1, 2), (0, -1, 4), (1, -1, 3), (0, 2, 2), (1, 2, 2)]:
            d.p(x0 + a * s, 6 + b, OR[c])
    d.sauver('manoir_colonne')


def entablement():
    """Le bandeau que portent les colonnes : corniche, denticules, frise à rosaces dorées."""
    d = Dessin(172, 20)
    d.r(0, 0, 172, 1, PIERRE[6])
    d.r(0, 1, 172, 2, PIERRE[5])
    d.r(0, 3, 172, 1, PIERRE[2])
    d.r(2, 4, 168, 4, PIERRE[1])
    for x in range(3, 168, 7):
        d.pierre(x, 4, 4, 3, 5)
    d.r(3, 8, 166, 9, PIERRE[4])
    d.r(3, 8, 166, 1, PIERRE[5])
    for x in range(12, 166, 21):
        for a, b, c in [(0, -2, 4), (0, 2, 2), (-2, 0, 4), (2, 0, 2), (-1, -1, 3), (1, -1, 3), (-1, 1, 3), (1, 1, 2), (0, 0, 1), (-1, 0, 4), (1, 0, 3), (0, -1, 4), (0, 1, 3)]:
            d.p(x + a, 12 + b, OR[c])
        if x + 10 < 166:
            d.r(x + 10, 9, 1, 7, PIERRE[2])
            d.r(x + 11, 9, 1, 7, PIERRE[6])
    d.r(3, 16, 166, 1, PIERRE[3])
    d.r(2, 17, 168, 2, PIERRE[5])
    d.r(2, 19, 168, 1, PIERRE[1])
    d.sauver('manoir_entablement')


def balustrade():
    d = Dessin(172, 26)
    for x in range(9, 164, 7):
        for y, demi, t in [(4, 2, 4), (5, 1, 4), (6, 1, 4), (7, 2, 5), (8, 2, 5), (9, 2, 4), (10, 2, 4), (11, 1, 4), (12, 1, 3), (13, 2, 5), (14, 3, 5), (15, 3, 5), (16, 3, 4), (17, 3, 4), (18, 2, 3), (19, 1, 4), (20, 2, 4)]:
            for i in range(-demi, demi):
                d.p(x + i, y, PIERRE[t + (1 if i < 0 else -1)])
    for y, t in enumerate([6, 5, 4, 1]):
        d.r(0, y, 172, 1, PIERRE[t])
    for y, t in zip(range(21, 26), [6, 5, 4, 3, 1]):
        d.r(0, y, 172, 1, PIERRE[t])
    for x in (0, 40, 120, 160):
        d.pierre(x, 0, 12, 25, 4)
        d.r(x + 3, 6, 6, 14, PIERRE[3])
        d.r(x + 4, 7, 5, 13, PIERRE[5])
        d.r(x, 25, 12, 1, PIERRE[1])
    d.sauver('manoir_balustrade')


def pomme():
    """Le vase de pierre à flamme dorée qui coiffe les piliers."""
    d = Dessin(22, 32)
    demis = [1, 2, 3, 4, 4, 5, 4, 3, 4, 7, 8, 7, 8, 9, 10, 10, 10, 10, 9, 9, 8, 6, 5, 3, 3, 4, 7, 8, 8, 9, 9, 9]
    for y, demi in enumerate(demis):
        for x in range(-demi, demi):
            q = (x + demi) / (2 * demi)
            if y < 8:
                d.p(11 + x, y, OR[4 if q < 0.35 else 3 if q < 0.7 else 2])
                continue
            t = 6 if 0.15 < q < 0.35 else 5 if q < 0.6 else 4 if q < 0.85 else 3
            if y in (11, 20, 24, 28):
                t -= 2
            if 12 < y < 20 and (x + 20) % 5 == 0:
                t -= 1
            d.p(11 + x, y, PIERRE[t])
    d.sauver('manoir_vase')


LETTRE_E = [
    '..#######..',
    '.##....###.',
    '##..#...##.',
    '##..#......',
    '##..#..#...',
    '##..####...',
    '##..#..#...',
    '##..#......',
    '##..#....#.',
    '.##.#..###.',
    '..#######..',
]


def blason():
    """L'écu du comte : couronne, champ pourpre à chevron, initiale dorée, feuillages."""
    d = Dessin(44, 52)
    cx = 22

    def demi(y):  # demi-largeur de l'écu, de y = 12 à 48
        return 15 if y < 30 else int(15 * math.sqrt(max(0, 1 - ((y - 30) / 19) ** 2)))
    for s in (-1, 1):  # rinceaux de part et d'autre
        for k in range(15):
            y = 18 + k * 2
            x = cx + s * (demi(y) + 2 + (k % 3 == 0) * 2) - (s > 0)
            for a, b, c in [(0, 0, 3), (s, 0, 4), (0, 1, 2), (s, 1, 2), (s * 2, 0, 3 if k % 3 == 0 else 2)]:
                d.p(x + a, y + b, OR[c])
    for y in range(12, 49):
        for x in range(-demi(y), demi(y)):
            bord = min(x + demi(y), demi(y) - 1 - x, y - 12, 3 if y < 30 else demi(y + 3) and 9)
            if bord < 3 or demi(y + 2) <= abs(x + 0.5):
                d.p(cx + x, y, OR[[2, 4, 3][min(2, max(0, bord))] if x < 4 else [1, 3, 2][min(2, max(0, bord))]])
            else:
                clair = x < 0
                d.p(cx + x, y, ('#a82a3c' if clair else '#7a1a30') if y > 15 else '#5a1226')
    for j, rang in enumerate(LETTRE_E):
        for i, c in enumerate(rang):
            if c == '#':
                d.p(cx - 5 + i + 1, 20 + j + 1, '#3a0c1a')
    for j, rang in enumerate(LETTRE_E):
        for i, c in enumerate(rang):
            if c == '#':
                d.p(cx - 5 + i, 20 + j, OR[4 if j < 5 else 3])
    for a, b, c in [(0, -2, 4), (-2, 0, 4), (2, 0, 2), (0, 2, 2), (0, 0, 3), (-1, -1, 4), (1, -1, 3), (-1, 1, 3), (1, 1, 2), (-1, 0, 4), (1, 0, 3), (0, -1, 4), (0, 1, 3)]:
        d.p(cx + a, 37 + b, OR[c])
    # Couronne.
    d.r(cx - 10, 9, 20, 1, OR[4])
    d.r(cx - 10, 10, 20, 2, OR[2])
    for k, x in enumerate((-10, -5, 0, 5, 9)):
        haut = [3, 5, 1, 5, 3][k]
        for y in range(haut, 9):
            w = 2 + (y - haut) // 2
            d.r(cx + x - w // 2, y, w, 1, OR[3 if x < 3 else 2])
        d.p(cx + x, haut - 1, '#e84a5a' if k % 2 == 0 else '#6ad0f0')
    d.contour()
    d.sauver('manoir_blason')


def fronton():
    """Devant d'une lucarne : pierre de taille, fronton à volutes et rosace."""
    d = Dessin(48, 72)
    h = random.Random(3)
    for rang in range(4):
        for x, l in ([(5, 19), (24, 19)] if rang % 2 else [(5, 10), (15, 18), (33, 10)]):
            d.pierre(x, 24 + rang * 12, l, 12, 4, False, h)
    for y in range(2, 22):  # fronton triangulaire mouluré
        demi = int((y - 1) * 1.13)
        for x in range(-demi, demi):
            bord = demi - abs(x + 0.5)
            t = 6 if bord < 2 else 4 if bord < 3.5 else 2 if bord < 4.6 else 4
            d.p(24 + x, y, PIERRE[t if x < 0 or t < 5 else 5])
    for y, t in zip(range(20, 25), [6, 5, 4, 2, 1]):
        d.r(1, y, 46, 1, PIERRE[t])
    for a in range(-3, 4):
        for b in range(-3, 4):
            q = math.hypot(a, b)
            if q < 3.6:
                d.p(24 + a, 14 + b, OR[1 if q > 2.8 else 4 if a + b < 0 else 3] if (a, b) != (0, 0) else '#a82a3c')
    d.contour()
    d.sauver('manoir_lucarne')


if __name__ == '__main__':
    for f in (mur, moulure, fenetre, colonne, entablement, balustrade, pomme, blason, fronton):
        f()
