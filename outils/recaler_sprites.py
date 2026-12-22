"""
Découpage et recalage des feuilles de sprites (voir docs/SPRITES.md).

ChatGPT livre souvent des images agrandies (×4 : 1024 × 1280 au lieu de 256 × 320).
Ce script :
  1. ramène l'image à la taille de la fiche (cases de 64 px), en prenant le pixel du centre
     de chaque bloc (pas de flou) ;
  2. rend la transparence nette (tout ou rien) ;
  3. recale chaque case : pieds sur la ligne y = 60 (sauf si la case est nettement plus haute :
     personnage qui vole ou qui saute), et personnage recentré horizontalement
     si une case est décalée par rapport aux autres de la même ligne (option --centrer) ;
  4. feuilles de combat, option --respiration : refait la ligne « attente » à partir de sa
     première image (images 2 et 4 : le haut du corps monte d'un pixel). ChatGPT redessine
     souvent le personnage d'une image à l'autre (la tête qui change de taille…) : ça tremble.

  5. option --flottement (personnages qui volent, comme Happy) : la ligne « attente » est refaite
     à partir de sa première image, et c'est tout le corps qui monte et descend (0, 1, 2, 1 pixels),
     au lieu du seul haut du corps.

  6. option --miroir : retourne chaque case (feuille de combat livrée tournée vers la droite :
     dans assets/, elles regardent toutes à gauche, et le jeu retourne celles des ennemis) ;
  7. option --case 128 : feuille de combat d'un grand ennemi (512 × 640, pieds sur y = 124).
  8. option --fin : feuille d'exploration en cases de 128 (512 × 512), réduite par moyenne. Pour un petit personnage (enfant)
     livré avec des pixels très fins : en cases de 64, son visage serait illisible. Mettre alors `"echelle": 0.5` dans sa fiche.

Utilisation :
  python3 outils/recaler_sprites.py image1.png [image2.png …] --sortie assets/sprites/fairy
Le nom de sortie garde la fin du nom d'origine (`…natsu_combat.png` → `natsu_combat.png`).
Nécessite Pillow (pip install pillow).
"""
import argparse
import re
from pathlib import Path

from PIL import Image, ImageOps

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


def reduire_fin(image, facteur):
    """Moyenne de chaque bloc (les traits d'un pixel ne disparaissent pas), sans mêler les bords au fond transparent."""
    taille = (image.size[0] // facteur, image.size[1] // facteur)
    return image.convert('RGBa').resize(taille, Image.BOX).convert('RGBA')


def nettoyer_alpha(image):
    px = image.load()
    for y in range(image.size[1]):
        for x in range(image.size[0]):
            r, g, b, a = px[x, y]
            px[x, y] = (r, g, b, 255) if a >= 128 else (0, 0, 0, 0)


def miroir(image):
    sortie = Image.new('RGBA', image.size)
    for y in range(0, image.size[1], CASE):
        for x in range(0, image.size[0], CASE):
            sortie.paste(ImageOps.mirror(image.crop((x, y, x + CASE, y + CASE))), (x, y))
    return sortie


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
            # Un écart de plus de 3 px est voulu (personnage qui vole, qui saute) : on n'y touche pas.
            if abs(dy) > 3:
                dy = 0
            dx = 0
            if centrer:
                dx = round(CASE / 2 - reference)
            sortie.paste(c, (i * CASE + dx, j * CASE + dy), c)
    return sortie


def respiration(image, haut_du_corps=None):
    """Ligne 1 (attente) : image 1 telle quelle, images 2 et 4 avec le haut du corps monté d'un pixel."""
    haut_du_corps = haut_du_corps or round(CASE * 44 / 64)
    base = image.crop((0, 0, CASE, CASE))
    montee = base.copy()
    haut = base.crop((0, 1, CASE, haut_du_corps))
    montee.paste((0, 0, 0, 0), (0, 0, CASE, haut_du_corps - 1))
    montee.paste(haut, (0, 0))
    for i, case in enumerate([base, montee, base, montee]):
        image.paste((0, 0, 0, 0), (i * CASE, 0, (i + 1) * CASE, CASE))
        image.paste(case, (i * CASE, 0))
    return image


def flottement(image):
    """Ligne 1 (attente) : tout le corps flotte (décalages 0, 1, 2, 1 pixels vers le haut)."""
    base = image.crop((0, 0, CASE, CASE))
    for i, dy in enumerate([0, 1, 2, 1]):
        case = Image.new('RGBA', (CASE, CASE))
        case.paste(base.crop((0, dy, CASE, CASE)), (0, 0))
        image.paste((0, 0, 0, 0), (i * CASE, 0, (i + 1) * CASE, CASE))
        image.paste(case, (i * CASE, 0))
    return image


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('images', nargs='+')
    p.add_argument('--sortie', required=True)
    p.add_argument('--centrer', action='store_true', help='recentrer chaque ligne horizontalement')
    p.add_argument('--flottement', action='store_true', help='feuilles de combat : tout le corps flotte dans la ligne « attente » (Happy…)')
    p.add_argument('--respiration', action='store_true', help='feuilles de combat : refaire la ligne « attente » à partir de sa première image')
    p.add_argument('--miroir', action='store_true', help='retourner chaque case (feuille de combat tournée vers la droite)')
    p.add_argument('--case', type=int, choices=[64, 128], default=64, help='taille des cases (128 : grand ennemi)')
    p.add_argument('--fin', action='store_true', help='exploration en cases de 128, pour un petit personnage aux pixels fins')
    args = p.parse_args()
    global CASE, PIEDS
    CASE, PIEDS = (128, 120) if args.fin else (args.case, args.case - 4)
    dossier = Path(args.sortie)
    dossier.mkdir(parents=True, exist_ok=True)
    for chemin in args.images:
        image = Image.open(chemin).convert('RGBA')
        colonnes = 4
        facteur = image.size[0] // (CASE * colonnes)
        if facteur < 1 or image.size[0] % (CASE * colonnes) or image.size[1] % (CASE * facteur):
            print(f'⚠ {chemin} : taille {image.size} qui n\'est pas un multiple exact de la fiche, ignorée')
            continue
        petite = (reduire_fin if args.fin else reduire)(image, facteur)
        nettoyer_alpha(petite)
        if args.miroir:
            petite = miroir(petite)
        petite = recaler(petite, args.centrer)
        if args.flottement and petite.size[1] == CASE * 5:
            petite = flottement(petite)
        elif args.respiration and petite.size[1] == CASE * 5:
            petite = respiration(petite)
        nom = re.search(r'([a-z0-9_]+_(combat|exploration))\.png$', Path(chemin).name)
        cible = dossier / (nom.group(1) + '.png' if nom else Path(chemin).name)
        petite.save(cible, optimize=True)
        print(f'✓ {cible} ({petite.size[0]} × {petite.size[1]}, réduit ×{facteur})')


if __name__ == '__main__':
    main()
