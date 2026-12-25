"""
Fabrique les cadres sans escaliers de l'écran de victoire (assets/interface/net/) à partir de
assets/interface/interface_victoire.png.

    pip install pillow numpy imageio-ffmpeg
    python3 outils/lisser_interface.py

À relancer si interface_victoire.png change. L'image est ramenée à 1 px par bloc de 4 × 4, agrandie 12 fois avec
le filtre xBR (il arrondit les escaliers en gardant des bords francs), puis réduite à deux fois sa taille à l'écran.
Les cadres à étirer gardent les mêmes proportions que dans src/engine/habillageInterface.js, 4 fois plus grands :
coins de 72 px, bouts de barre de 28 px, bouts de bouton de 68 px.
"""
import subprocess
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw

RACINE = Path(__file__).resolve().parent.parent / 'assets/interface'
SORTIE = RACINE / 'net'
BLOC = 4
CONTOUR = (0x24, 0x14, 0x28)
# x, y, largeur, hauteur dans la planche (les mêmes que reperesVictoire() trouve dans le jeu)
ELEMENTS = {
    'banniere': (268, 36, 1000, 160),
    'carte': (104, 244, 640, 260),
    'panneau': (872, 244, 560, 260),
    'barre-pv': (528, 556, 480, 40),
    'barre-pm': (528, 632, 480, 40),
    'barre-xp': (528, 708, 480, 40),
    'ruban': (416, 820, 700, 120),
}
COIN, BOUT, BOUT_BARRE, BORD = 18, 17, 7, 24


def xbr(image, n):
    l, h = image.size
    commande = [imageio_ffmpeg.get_ffmpeg_exe(), '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{l}x{h}', '-i', '-',
                '-vf', f'format=bgr0,xbr=n={n},format=rgb24', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']
    sortie = subprocess.run(commande, input=image.convert('RGB').tobytes(), stdout=subprocess.PIPE, check=True).stdout
    return Image.frombytes('RGB', (l * n, h * n), sortie)


def lisser(image, k):
    """Agrandit k fois sans escaliers. La transparence est lissée à part, sur un fond de la couleur du contour."""
    alpha = image.getchannel('A').point(lambda v: 255 if v > 128 else 0)
    couleurs = Image.new('RGB', image.size, CONTOUR)
    couleurs.paste(image.convert('RGB'), mask=alpha)

    def agrandir(source, fond):
        marge = Image.new('RGB', (image.width + 4, image.height + 4), fond)
        marge.paste(source, (2, 2))
        grand = xbr(xbr(marge, 4), 3).crop((24, 24, 24 + image.width * 12, 24 + image.height * 12))
        return grand.resize((image.width * k, image.height * k), Image.LANCZOS)

    resultat = agrandir(couleurs, CONTOUR)
    resultat.putalpha(agrandir(alpha.convert('RGB'), (0, 0, 0)).convert('L'))
    return resultat


def etirable(image, bx, by=None, k=4, milieu=9):
    """Cadre à étirer (1 px entre ses bouts) : le milieu est élargi le temps du lissage, pour que les coins n'y bavent pas."""
    def tranches(taille, bord):
        return [*range(bord), *[bord] * milieu, *range(taille - bord, taille)]

    def garder(taille, bord):
        centre = (bord + milieu // 2) * k
        return [*range(bord * k), *[centre] * k, *range(taille - bord * k, taille)]

    a = np.array(image)
    a = a[:, tranches(image.width, bx)]
    if by:
        a = a[tranches(image.height, by)]
    g = np.array(lisser(Image.fromarray(a), k))
    g = g[:, garder(g.shape[1], bx)]
    if by:
        g = g[garder(g.shape[0], by)]
    return Image.fromarray(g)


def cadre(panneau, avec_joyau):
    """Même découpe que cadre() dans habillageInterface.js."""
    a = np.array(panneau)
    h, l = a.shape[:2]
    lignes = [*range(COIN), BORD, *range(h - COIN, h)]
    droite = a[np.ix_(lignes, range(l - COIN, l))]
    gauche = a[np.ix_(lignes, range(COIN))] if avec_joyau else droite[:, ::-1]
    return Image.fromarray(np.concatenate([gauche, a[np.ix_(lignes, [BORD])], droite], 1))


def fond_du_cadre(cadre, nuit):
    """
    Cadre du combat, sans les petits traits du parchemin (étirés près d'un texte, ils ressemblent à des tirets).
    nuit : le parchemin devient transparent, le style peint un fond sombre dessous.
    """
    a = np.array(cadre)
    h, l = a.shape[:2]
    clair = (a[..., 3] > 200) & (a[..., 0] > 215) & (a[..., 1] > 180) & (a[..., 2] > 125)

    def remplir(depart, permis):
        vus, pile = np.zeros((h, l), bool), [depart]
        while pile:
            y, x = pile.pop()
            if 0 <= y < h and 0 <= x < l and permis[y, x] and not vus[y, x]:
                vus[y, x] = True
                pile += [(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)]
        return vus

    parchemin = remplir((h // 2, l // 2), clair)
    traits = ~parchemin & ~remplir((0, 0), ~parchemin)
    a[traits] = a[h // 2, l // 2]
    if nuit:
        a[parchemin | traits] = (26, 19, 36, 0)
    return Image.fromarray(a)


def bouton(ruban, panneau):
    """Même découpe que bouton() dans habillageInterface.js."""
    haut, plaque, coin = 25, 15, 4
    r, p = np.array(ruban), np.array(panneau)
    b = np.zeros((haut, BOUT * 2 + 1, 4), np.uint8)
    b[:, coin:BOUT + 1] = r[:haut, 50:51]
    b[:5, :coin] = r[:5, plaque:plaque + coin]
    b[5:haut - 5, :coin] = r[5:6, plaque:plaque + coin]
    b[haut - 5:, :coin] = r[:5, plaque:plaque + coin][::-1]
    for y in range(10):
        demi = int(5.5 - abs(y - 4.5))
        b[7 + y, 10 - demi:11 + demi] = p[28 + y, 134 - demi:135 + demi]
    b[:, BOUT + 1:] = b[:, :BOUT][:, ::-1]
    return Image.fromarray(b)


def losange(carte, cx, cy, rx, ry):
    """Petit losange doré à quatre facettes : trop petit dans le dessin (5 px) pour que le lissage garde sa forme."""
    f = 4
    calque = Image.new('RGBA', (carte.width * f, carte.height * f))
    d = ImageDraw.Draw(calque)
    pointe = lambda dx, dy: ((cx + dx) * f, (cy + dy) * f)
    d.polygon([pointe(0, -ry - 3), pointe(rx + 3, 0), pointe(0, ry + 3), pointe(-rx - 3, 0)], fill=(*CONTOUR, 255))
    for sx, sy, couleur in ((-1, -1, (255, 240, 184)), (1, -1, (255, 207, 98)), (-1, 1, (228, 154, 52)), (1, 1, (176, 98, 32))):
        d.polygon([pointe(0, 0), pointe(sx * rx, 0), pointe(0, sy * ry)], fill=(*couleur, 255))
    carte.alpha_composite(calque.resize(carte.size, Image.LANCZOS))


def main():
    planche = Image.open(RACINE / 'interface_victoire.png').convert('RGBA')
    m = {nom: planche.crop((x, y, x + l, y + h)).resize((l // BLOC, h // BLOC), Image.NEAREST) for nom, (x, y, l, h) in ELEMENTS.items()}
    carte = lisser(m['carte'], 6)
    for y in (87, 303):
        ImageDraw.Draw(carte).rectangle((335, y - 18, 379, y + 18), fill=carte.getpixel((397, y)))
        losange(carte, 357, y, 12, 14)
    images = {
        'banniere': lisser(m['banniere'], 4),
        'carte': carte,
        'ruban': lisser(m['ruban'], 4),
        **{nom: etirable(m[nom], BOUT_BARRE) for nom in ('barre-pv', 'barre-pm', 'barre-xp')},
        'cadre': etirable(cadre(m['panneau'], False), COIN, COIN),
        'cadre-joyau': etirable(cadre(m['panneau'], True), COIN, COIN),
        'bouton': etirable(bouton(m['ruban'], m['panneau']), BOUT),
    }
    images['cadre-uni'] = fond_du_cadre(images['cadre'], nuit=False)
    images['cadre-nuit'] = fond_du_cadre(images['cadre'], nuit=True)
    SORTIE.mkdir(exist_ok=True)
    for nom, image in images.items():
        image.save(SORTIE / f'{nom}.png')
        print(nom, image.size)


if __name__ == '__main__':
    main()
