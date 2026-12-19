# Pingouin Braisé

Jeu multi-mondes jouable dans le navigateur, entre amis. Voir [`docs/VISION.md`](docs/VISION.md).

**Jouer :** https://emmanuelpannier002.github.io/pingouin-braise/
(accès direct à la guilde Fairy Tail : ajouter `?monde=fairy` à l'adresse)

## Commandes

```bash
npm install      # une seule fois
npm run dev      # jeu en local sur http://localhost:5173
npm test         # tests de la logique (Vitest)
npm run build    # version publiable dans dist/
```

Chaque push sur `main` lance les tests puis publie le jeu sur GitHub Pages
(réglage du dépôt nécessaire une fois : *Settings › Pages › Source : GitHub Actions*).

## Organisation

```
src/engine/   moteur : rendu HD-2D, sprites, entrées, scène de combat
src/combat/   logique du combat (pure, testée dans Node)
src/hub/      le hub et ses portails
src/worlds/   un dossier par monde (fairy/…)
content/      données des univers (personnages, magies, textes)
assets/       sprites et sons (voir docs/SPRITES.md)
tests/        tests Vitest
```

Projet de fan, non commercial.
