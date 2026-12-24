#!/usr/bin/env python3
"""Dessine le manoir du comte Ebar pour la carte du monde (assets/textures/fairy/carte_shirotsume.png).

Dessin provisoire, au même format que les autres villes de la carte (256 × 256, blocs de 2 pixels, contour sombre) :
il sera remplacé par l'image de ChatGPT du même nom.  Usage : python3 outils/dessiner_manoir_carte.py
"""
from pathlib import Path

from PIL import Image

SORTIE = Path(__file__).resolve().parent.parent / 'assets/textures/fairy/carte_shirotsume.png'
CONTOUR = (42, 26, 32, 255)
ROSE = ['#f6d2c0', '#ecbcaa', '#c9958c']
PIERRE = ['#f0d0a0', '#d9ac78', '#a87a58']
ARDOISE = ['#8fa4d8', '#6478b4', '#465890', '#33406e']
VOLET, VITRE, BOIS, OR, CREME = '#2f8a62', '#ffd070', '#9a5228', '#f6b13c', '#fdf0d8'

im = Image.new('RGBA', (128, 128))


def rvb(c):
    return tuple(int(c[k:k + 2], 16) for k in (1, 3, 5)) + (255,)


def rect(x, y, l, h, c):
    im.paste(rvb(c), (x, y, x + l, y + h))


def ligne_ardoise(x, y, l, rang, ombre=0):
    """Une rangée d'ardoises : claire en haut de l'écaille, joint sombre un pixel sur trois."""
    for i in range(l):
        ton = (2 if (i + rang * 2) % 4 == 0 else 1 if rang % 2 else 0) + ombre
        im.putpixel((x + i, y), rvb(ARDOISE[min(3, ton)]))


def toit(x, y, l, h):
    for k in range(h):
        r = max(0, 2 - k // 2)
        ligne_ardoise(x + r, y + k, l - 2 * r, k, 1 if k == h - 1 else 0)


def fenetre(x, y, volets=True):
    rect(x, y, 2, 3, VITRE)
    rect(x, y + 2, 2, 1, '#d98a3a')
    if volets:
        rect(x - 1, y, 1, 3, VOLET)
        rect(x + 2, y, 1, 3, VOLET)


def mur(x, y, l, h):
    rect(x, y, l, h, ROSE[1])
    rect(x, y, l // 2, h, ROSE[0])
    rect(x, y, l, 1, ROSE[2])
    rect(x, y + h - 3, l, 3, PIERRE[1])
    for i in range(0, l, 4):
        rect(x + i, y + h - 3 + (i // 4) % 3, 2, 1, PIERRE[2])


def tour(x, y, l, h, pointe):
    """Tour ronde : claire à gauche, sombre à droite, fenêtres éclairées et toit en cône."""
    for i in range(l):
        rect(x + i, y, 1, h, PIERRE[0 if i < l * 0.4 else 1 if i < l * 0.75 else 2])
    for k in range(2, h, 3):
        rect(x + (k * 2) % (l - 1), y + k, 2, 1, PIERRE[2])
    for k in range(3, h - 4, 8):
        rect(x + l // 2 - 1, y + k, 2, 4, VITRE)
        rect(x + l // 2 - 1, y + k + 4, 2, 1, CREME)
    rect(x - 1, y, l + 2, 1, CREME)
    rect(x - 1, y + h - 1, l + 2, 1, PIERRE[0])
    base = l + 4
    for k in range(pointe):
        demi = (k + 1) * base / pointe / 2
        g, d = round(x + l / 2 - demi), round(x + l / 2 + demi)
        for i in range(g, d):
            t = (i - g) / max(1, d - g)
            ton = 0 if t < 0.35 else 1 if t < 0.65 else 2
            im.putpixel((i, y - pointe + k), rvb(ARDOISE[min(3, ton + (1 if (k + i) % 4 == 0 else 0))]))
    rect(x + l // 2, y - pointe - 3, 1, 3, OR)


BAS = 122
# Les ailes, puis le corps central plus haut, puis les quatre tours et le perron.
for x in (30, 78):
    mur(x, BAS - 15, 20, 15)
    toit(x - 1, BAS - 24, 22, 10)
    for i in (4, 13):
        fenetre(x + i, BAS - 12)
        fenetre(x + i, BAS - 6, False)
        rect(x + i - 1, BAS - 21, 4, 1, CREME)
        rect(x + i, BAS - 20, 2, 2, VITRE)
mur(52, BAS - 24, 24, 24)
toit(50, BAS - 36, 28, 13)
for i in (3, 11, 19):
    fenetre(52 + i, BAS - 21)
    rect(51 + i, BAS - 33, 4, 1, CREME)
    rect(52 + i, BAS - 32, 2, 3, VITRE)
for i in (3, 19):
    fenetre(52 + i, BAS - 13)
rect(58, BAS - 14, 12, 2, CREME)
rect(63, BAS - 15, 2, 4, '#a8283a')
rect(58, BAS - 12, 12, 10, ROSE[2])
rect(62, BAS - 9, 4, 8, BOIS)
rect(63, BAS - 5, 1, 1, OR)
for x in (58, 60, 67, 69):
    rect(x, BAS - 12, 1, 11, CREME)
rect(57, BAS - 2, 14, 1, CREME)
rect(56, BAS - 1, 16, 1, PIERRE[0])
tour(46, BAS - 29, 7, 29, 15)
tour(75, BAS - 29, 7, 29, 15)
tour(26, BAS - 20, 6, 20, 11)
tour(96, BAS - 20, 6, 20, 11)

# Contour sombre tout autour, puis agrandissement ×2 : les mêmes blocs que les autres villes.
plein = im.getchannel('A').load()
bord = im.copy()
for y in range(128):
    for x in range(128):
        if plein[x, y]:
            continue
        if any(0 <= x + a < 128 and 0 <= y + b < 128 and plein[x + a, y + b] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            bord.putpixel((x, y), CONTOUR)
bord.resize((256, 256), Image.NEAREST).save(SORTIE)
print(SORTIE)
