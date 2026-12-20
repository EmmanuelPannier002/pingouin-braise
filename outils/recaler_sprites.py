"""
Découpage et recalage des feuilles de sprites (voir docs/SPRITES.md).

ChatGPT livre souvent des images agrandies (×4 : 1024 × 1280 au lieu de 256 × 320).
Ce script :
  1. ramène l'image à la taille de la fiche (cases de 64 px), en prenant le pixel du centre
     de chaque bloc (pas de flou) ;
  2. rend la transparence nette (tout ou rien) ;
  3. recale chaque case : pieds sur la ligne y = 60, et personnage recentré horizontalement
     si une case est décalée par rapport aux autres de la même ligne (option --centrer).

Utilisation :
  python3 outils/recaler_sprites.py image1.png [image2.png …] --sortie assets/sprites/fairy
Le nom de sortie garde la fin du nom d'origine (`…natsu_combat.png` → `natsu_combat.png`).
Nécessite Pillow (pip install pillow).
"""
import argparse
import re
from pathlib import Path

from PIL import Image

CASE = 64
PIEDS = 60  # ligne des pieds dans une case de 64


def reduire(image, facteur):
    if facteur == 1:
        return image.copy()
    l, h = image.size[0] // facteur, image.size[1] // facteur
    petite = Image.new('RGBA', (l, h))
    src, dst = image.load(), petite.load()
    milieu = facteur // 2
    for y in range(h):
        for x in range(l):
            dst[x, y] = src[x * facteur + milieu, y * facteur + milieu]
    return petite


def nettoyer_alpha(image):
    px = image.load()
    for y in range(image.size[1]):
        for x in range(image.size[0]):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)


def recaler(image, centrer):
    colonnes, lignes = image.size[0] // CASE, image.size[1] // CASE
    sortie = Image.new('RGBA', image.size)
    for j in range(lignes):
        cases = [image.crop((i * CASE, j * CASE, (i + 1) * CASE, (j + 1) * CASE)) for i in range(colonnes)]
        boites = [c.getchannel('A').getbbox() for c in cases]
        # Centre horizontal de référence : la médiane de la ligne (la première image est la pose neutre).
        centres = sorted((b[0] + b[2]) / 2 for b in boites if b)
        reference = centres[len(centres) // 2] if centres else CASE / 2
        for i, (c, b) in enumerate(zip(cases, boites)):
            if not b:
                continue
            dy = PIEDS - b[3]
            dx = 0
            if centrer:
                dx = round(CASE / 2 - reference)
            sortie.paste(c, (i * CASE + dx, j * CASE + dy), c)
    return sortie


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('images', nargs='+')
    p.add_argument('--sortie', required=True)
    p.add_argument('--centrer', action='store_true', help='recentrer chaque ligne horizontalement')
    args = p.parse_args()
    dossier = Path(args.sortie)
    dossier.mkdir(parents=True, exist_ok=True)
    for chemin in args.images:
        image = Image.open(chemin).convert('RGBA')
        colonnes = 4
        facteur = image.size[0] // (CASE * colonnes)
        if facteur < 1 or image.size[0] % (CASE * colonnes) or image.size[1] % (CASE * facteur):
            print(f'⚠ {chemin} : taille {image.size} qui n\'est pas un multiple exact de la fiche, ignorée')
            continue
        petite = reduire(image, facteur)
        nettoyer_alpha(petite)
        petite = recaler(petite, args.centrer)
        nom = re.search(r'([a-z0-9_]+_(combat|exploration))\.png$', Path(chemin).name)
        cible = dossier / (nom.group(1) + '.png' if nom else Path(chemin).name)
        petite.save(cible, optimize=True)
        print(f'✓ {cible} ({petite.size[0]} × {petite.size[1]}, réduit ×{facteur})')


if __name__ == '__main__':
    main()
