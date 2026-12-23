#!/usr/bin/env python3
"""Affine le contour noir d'une feuille de sprites : le trait revient à 1 pixel, comme sur Natsu.

    python3 outils/affiner_contour.py assets/sprites/fairy/horologium_combat.png --case 128 [--sortie autre.png]

Le noir qui ne touche aucune couleur est du trait en trop : il devient transparent, en partant de l'extérieur, puis
dans les creux que le trait avait bouchés (entre un bras et le corps). Le dessin et les membres sombres ne changent pas.
Relancer l'outil sur une feuille déjà affinée ne change rien ou presque : regarder quand même le résultat à côté de Natsu.
"""
import argparse

import numpy as np
from PIL import Image

NOIR = 30  # en dessous (canal le plus clair) : couleur du contour
SOMBRE = 75  # poussières sombres perdues dans le trait
CREUX = 6  # taille minimale d'un creux à rouvrir, en pixels
TACHE = 12  # une tache sombre isolée plus petite est effacée


def voisins(m):
    """Pixels dont un voisin direct (haut, bas, gauche, droite) est dans m."""
    p = np.pad(m, 1)
    return p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]


def etendre(depart, permis):
    """Remplit de proche en proche, sans sortir de « permis »."""
    while True:
        suite = depart | (permis & voisins(depart))
        if (suite == depart).all():
            return depart
        depart = suite


def groupes(m):
    reste = m.copy()
    while reste.any():
        graine = np.zeros_like(reste)
        graine[tuple(np.argwhere(reste)[0])] = True
        g = etendre(graine, reste)
        yield g
        reste &= ~g


def affiner(case):
    """Affine une case (modifiée sur place) ; renvoie le nombre de pixels de trait retirés."""
    plein = case[..., 3] > 128
    clarte = case[..., :3].max(-1)
    noir = plein & (clarte < NOIR)
    for g in list(groupes(plein & ~noir & (clarte < SOMBRE))):
        # Entourées de noir seulement : à côté d'une couleur, c'est l'ombre du dessin.
        if g.sum() <= 3 and not (voisins(g) & plein & ~noir & ~g).any():
            noir |= g
    en_trop = noir & ~voisins(plein & ~noir)
    dehors = etendre(~plein, en_trop)
    for g in groupes(en_trop & ~dehors):
        if g.sum() >= CREUX:
            dehors |= g
    case[dehors & plein] = 0
    for g in groupes(case[..., 3] > 128):
        if g.sum() < TACHE and case[g][:, :3].max() < SOMBRE:
            case[g] = 0
    return int((dehors & plein).sum())


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('image')
    a.add_argument('--case', type=int, default=64, help='côté d’une case : 64, ou 128 pour un grand')
    a.add_argument('--sortie', help='par défaut, remplace l’image')
    o = a.parse_args()
    feuille = np.array(Image.open(o.image).convert('RGBA'))
    n = o.case
    for y in range(0, feuille.shape[0], n):
        print(f'ligne {y // n} :', *(affiner(feuille[y : y + n, x : x + n]) for x in range(0, feuille.shape[1], n)), 'pixels retirés')
    Image.fromarray(feuille).save(o.sortie or o.image)


if __name__ == '__main__':
    main()
