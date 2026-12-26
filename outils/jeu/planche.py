"""
Examine une planche de sprites (reçue de ChatGPT, ou déjà recalée) avant de la mettre dans le jeu.

  python3 outils/jeu/planche.py recue_combat.png [autre.png …] --sortie /tmp/planches [--case 128]

Écrit ce qui cloche (taille, fond opaque, dessin qui déborde, pieds, pose affaiblie déjà couchée), les options à donner
à outils/recaler_sprites.py, et une image agrandie avec le nom de chaque ligne et la ligne des pieds : l'OUVRIR pour
vérifier le sens du regard et les poses, que le script ne sait pas juger. Nécessite Pillow.
"""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw

LIGNES = {5: ['attente', 'attaque', 'magie', 'degats', 'ko'], 4: ['bas', 'gauche', 'droite', 'haut'], 1: ['affaibli']}


def verifier_style(image, case, case_voulue):
    """Compare au style de Natsu, Lucy et Macao : taille des pixels et nombre de couleurs (mêmes mesures sur toutes les planches gardées)."""
    facteur = max(1, case // case_voulue)
    opaques = [p[:3] for p in image.getdata() if p[3] > 200]
    couleurs = len(set(opaques))
    # Sur une vraie grille, réduire puis agrandir ne change rien.
    grille = image.resize((image.width // facteur, image.height // facteur), Image.NEAREST).resize(image.size, Image.NEAREST)
    pareils = sum(a[3] > 200 and sum(abs(x - y) for x, y in zip(a[:3], b[:3])) < 24 for a, b in zip(image.getdata(), grille.getdata()))
    part = pareils / max(1, len(opaques))
    print(f'  style : {couleurs} couleurs, {part:.0%} des pixels sur la grille de {facteur} × {facteur}')
    if couleurs > 64 or part < 0.6:
        print('  ✗ PAS LE STYLE DU JEU (pixels trop fins ou dégradés) : ne pas la livrer telle quelle, voir « Même style » dans le skill personnages-et-sprites.')


def examiner(chemin, case_voulue, sortie):
    image = Image.open(chemin).convert('RGBA')
    l, h = image.size
    print(f'\n{Path(chemin).name} : {l} × {h}')
    # 4 colonnes toujours ; le nombre de lignes se lit dans les proportions.
    lignes = next((n for n in LIGNES if abs(h * 4 / l - n) < 0.02), None)
    if not lignes:
        print('  ✗ proportions inattendues : 4 colonnes × 5 lignes (combat), 4 × 4 (exploration) ou 4 × 1 (affaibli). À redemander.')
        return
    noms = LIGNES[lignes]
    combat = lignes == 5
    case = l // 4
    if l % (case_voulue * 4) or h % case_voulue:
        print(f'  ✗ pas un multiple exact de cases de {case_voulue} px : recaler_sprites.py la refusera. Redemander {case_voulue * 16} × {case_voulue * 4 * lignes}.')
    echelle = case / 64
    alpha = image.getchannel('A').point(lambda a: 255 if a >= 128 else 0)
    if alpha.getextrema()[0] == 255:
        print('  ✗ fond opaque (damier ou couleur dessinés) : redemander un vrai fond transparent.')
        return
    boites = [[alpha.crop((i * case, j * case, (i + 1) * case, (j + 1) * case)).getbbox() for i in range(4)] for j in range(lignes)]
    verifier_style(image, case, case_voulue)
    options = []
    for nom, ligne in zip(noms, boites):
        soucis = []
        if any(b is None for b in ligne):
            soucis.append('case vide')
        pleines = [b for b in ligne if b]
        if any(b[0] == 0 or b[2] == case or b[1] == 0 or b[3] == case for b in pleines):
            soucis.append('le dessin touche le bord de sa case (coupé, ou débordement du voisin)')
        pieds = [round((b[3]) / echelle) for b in pleines]
        if pieds and max(pieds) - min(pieds) > 3 and nom != 'ko':
            soucis.append(f'pieds à des hauteurs différentes {pieds} (voulu si le personnage vole ou saute)')
        elif pieds and any(abs(p - 60) > 3 for p in pieds) and nom != 'ko':
            soucis.append(f'pieds loin de y = 60 {pieds} : le recalage ne corrige que 3 px')
        if soucis:
            print(f'  ⚠ {nom} : ' + ' ; '.join(soucis))
    if combat:
        garde = [b for b in boites[0] if b]
        if garde and max(b[3] - b[1] for b in garde) - min(b[3] - b[1] for b in garde) > 1.5 * echelle:
            print('  ⚠ attente : le personnage change de taille, il tremblera')
        options.append('--respiration (ou --flottement s\'il vole)')
        b = boites[4][1]
        if b and (b[2] - b[0]) > 1.2 * (b[3] - b[1]):
            print('  ⚠ ko, 2e image déjà couchée : le jeu fabriquera la pose « affaibli » (accroupi). À regarder en combat ;')
            print('    si elle est laide, fournir <id>_affaibli.png (4 images à genoux).')
        centres = [(b[0] + b[2]) / 2 / echelle for b in garde]
        if centres and abs(sum(centres) / len(centres) - 32) > 4:
            options.append('--centrer')
        options.append("--miroir si elle regarde du mauvais côté (ennemi : à DROITE ; héros et esprit : à GAUCHE)")
        options.append("--retourner-ko si, dans « ko », il est couché du mauvais côté (sur le dos : pieds là où il regarde ; sur le ventre : tête)")
    if case_voulue == 128:
        options.append('--case 128')
    print('  options de recaler_sprites.py : ' + (', '.join(options) or 'aucune'))

    # Image de contrôle.
    t = 192
    gauche = 90
    vue = Image.new('RGBA', (gauche + 4 * t, lignes * t), (58, 66, 92, 255))
    grande = image.resize((4 * t, lignes * t), Image.NEAREST if case <= t else Image.LANCZOS)
    vue.alpha_composite(grande, (gauche, 0))
    trait = ImageDraw.Draw(vue)
    for j, nom in enumerate(noms):
        trait.text((6, j * t + t // 2), nom, fill='white')
        trait.line([(gauche, j * t + t * 60 // 64), (gauche + 4 * t, j * t + t * 60 // 64)], fill=(255, 90, 90, 255))
        trait.line([(0, j * t), (gauche + 4 * t, j * t)], fill=(150, 160, 190, 255))
    for i in range(4):
        trait.line([(gauche + i * t, 0), (gauche + i * t, lignes * t)], fill=(150, 160, 190, 255))
    sortie.mkdir(parents=True, exist_ok=True)
    cible = sortie / f'controle_{Path(chemin).stem}.png'
    vue.convert('RGB').save(cible)
    print(f'  à ouvrir : {cible}')


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('images', nargs='+')
    p.add_argument('--sortie', required=True)
    p.add_argument('--case', type=int, choices=[64, 128], default=64, help='128 : grand ennemi')
    a = p.parse_args()
    for chemin in a.images:
        examiner(chemin, a.case, Path(a.sortie))


if __name__ == '__main__':
    main()
