/**
 * Cherche les sols superposés à la même hauteur : la carte graphique hésite entre les deux, et le sol tremble dès
 * que la caméra bouge. Une capture fixe ne le montre pas.
 *
 *   npm run dev -- --port 5173          (dans un autre terminal)
 *   node .claude/skills/graphismes/scripts/sols.mjs [lieu …]          (tous les lieux par défaut)
 */
import { ADRESSE, lancerNavigateur } from './commun.mjs';

const LIEUX = [
  'ville', 'shirotsume', 'auberge', 'vetements', 'melon', 'hargeon', 'port', 'port&etape=ruines', 'carte', 'guilde', 'restaurant', 'magie', 'equipement',
  'appartement&drapeaux=mage_rentre,appartement_lucy&equipe=natsu,happy,lucy', 'bateau', 'hakobe', 'foret', 'foret_fond',
];

/** Dans la page : les paires de surfaces plates et horizontales qui se recouvrent à moins d'un millième d'unité. */
function chercher() {
  const { scene } = window.__exploration;
  scene.updateMatrixWorld(true);
  const plats = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || [o.material].flat().some((m) => !m.depthWrite)) return;
    o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (b.max.y - b.min.y < 1e-4) plats.push(b);
  });
  const trouves = [];
  plats.forEach((a, i) =>
    plats.slice(i + 1).forEach((b) => {
      const x1 = Math.max(a.min.x, b.min.x);
      const x2 = Math.min(a.max.x, b.max.x);
      const z1 = Math.max(a.min.z, b.min.z);
      const z2 = Math.min(a.max.z, b.max.z);
      if (x2 <= x1 || z2 <= z1 || (x2 - x1) * (z2 - z1) < 0.25 || Math.abs(a.min.y - b.min.y) > 1e-3) return;
      trouves.push(`x ${x1.toFixed(1)} à ${x2.toFixed(1)}, z ${z1.toFixed(1)} à ${z2.toFixed(1)}, hauteur ${a.min.y.toFixed(3)}`);
    }),
  );
  return { surfaces: plats.length, trouves };
}

const file = process.argv.length > 2 ? process.argv.slice(2) : [...LIEUX];
await Promise.all(
  [1, 2, 3].map(async () => {
    while (file.length) {
      const lieu = file.shift();
      const navigateur = await lancerNavigateur();
      try {
        const page = await navigateur.newPage({ viewport: { width: 320, height: 180 } });
        await page.goto(`${ADRESSE}?monde=fairy&lieu=${lieu}`);
        await page.waitForFunction(() => window.__exploration, null, { timeout: 90000 });
        const { surfaces, trouves } = await page.evaluate(chercher);
        console.log(`${lieu} : ${surfaces} surfaces plates, ${trouves.length ? `⚠ superposées :\n  ${trouves.join('\n  ')}` : 'aucune superposée'}`);
        if (trouves.length) process.exitCode = 1;
      } finally {
        await navigateur.close();
      }
    }
  }),
);
