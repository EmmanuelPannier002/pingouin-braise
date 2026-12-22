/**
 * Vérifie que le jeu en ligne est bien la dernière version de main. À lancer après une fusion.
 *
 *   git fetch origin main && node .claude/skills/graphismes/scripts/en-ligne.mjs --textes "Tauros,Horlogium" --images taurus_combat,sapin_neige
 *
 *   --textes a,b   textes nouveaux qui doivent être dans le jeu publié
 *   --images a,b   images nouvelles (sans .png) : celles du site doivent être identiques à celles de main
 *
 * Si la publication est encore en cours, il le dit et s'arrête (code 2) : le relancer un peu plus tard.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lireOptions } from './commun.mjs';

const o = lireOptions(['textes', 'images']);
const DEPOT = 'EmmanuelPannier002/pingouin-braise';
const SITE = 'https://emmanuelpannier002.github.io/pingouin-braise/';
const lancer = (cmd, ...args) => execFileSync(cmd, args, { maxBuffer: 64 * 1024 * 1024 });
// curl et non fetch : il passe par le proxy des machines de travail. L'adresse change à chaque fois : pas de vieux cache.
const telecharger = (chemin) => lancer('curl', '-sSf', '--max-time', '40', `${SITE}${chemin}?v=${Date.now()}`);
const empreinte = (octets) => createHash('sha256').update(octets).digest('hex');
let ok = true;
const verdict = (bon, texte) => {
  ok &&= bon;
  console.log(`${bon ? '✓' : '✗'} ${texte}`);
};

const main = lancer('git', 'rev-parse', 'origin/main').toString().trim();
const { workflow_runs: runs } = JSON.parse(lancer('gh', 'api', `repos/${DEPOT}/actions/workflows/deploiement.yml/runs?branch=main&head_sha=${main}&per_page=1`));
const run = runs[0];
if (!run || run.status !== 'completed') {
  console.log(`… publication de ${main.slice(0, 7)} ${run ? 'en cours' : 'pas encore lancée'} : relancer dans une minute ou deux`);
  process.exit(2);
}
verdict(run.conclusion === 'success', `publication de ${main.slice(0, 7)} : ${run.conclusion} (${run.html_url})`);

const page = telecharger('').toString();
const entree = page.match(/src="\.\/(assets\/index-[^"]+\.js)"/)?.[1];
verdict(Boolean(entree), 'la page du jeu répond');
if (entree) {
  // Le monde Fairy Tail est dans un fichier à part, chargé à la demande : on suit les liens entre fichiers.
  const fichiers = new Map();
  const suite = [entree];
  while (suite.length) {
    const f = suite.pop();
    if (fichiers.has(f)) continue;
    const js = telecharger(f).toString();
    fichiers.set(f, js);
    for (const [, nom] of js.matchAll(/["'`](?:\.\/|assets\/)?([\w-]+-[\w-]{8}\.js)["'`]/g)) suite.push(`assets/${nom}`);
  }
  const code = [...fichiers.values()].join('\n');
  for (const t of (o.textes ?? '').split(',').filter(Boolean)) verdict(code.includes(t.trim()), `texte « ${t.trim()} »`);
  const chemins = lancer('git', 'ls-tree', '-r', '--name-only', 'origin/main', 'assets').toString().split('\n');
  for (const nom of (o.images ?? '').split(',').filter(Boolean)) {
    const chemin = chemins.find((c) => c.endsWith(`/${nom.trim()}.png`));
    if (!chemin) {
      verdict(false, `image ${nom} : absente de main`);
      continue;
    }
    const attendue = lancer('git', 'show', `origin/main:${chemin}`);
    const publiee = code.match(new RegExp(`assets/${nom.trim()}-[\\w-]{8}\\.png`))?.[0] ?? code.match(new RegExp(`${nom.trim()}-[\\w-]{8}\\.png`))?.[0];
    // Vite met les toutes petites images directement dans le code.
    const bon = publiee ? empreinte(telecharger(publiee.startsWith('assets/') ? publiee : `assets/${publiee}`)) === empreinte(attendue) : code.includes(attendue.toString('base64'));
    verdict(bon, `image ${nom}${publiee ? '' : ' (incluse dans le code)'}`);
  }
}
console.log(ok ? `\n✓ En ligne : ${SITE}` : '\n✗ Le jeu en ligne n\'est pas à jour');
process.exitCode = ok ? 0 : 1;
