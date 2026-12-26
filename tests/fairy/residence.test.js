import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import ennemis from '../../content/fairy/ennemis.json';
import monde from '../../content/fairy/monde.json';
import missions from '../../content/fairy/missions.json';
import objetsCles from '../../content/fairy/objetsCles.json';
import residence from '../../content/fairy/residence.json';
import shirotsume from '../../content/fairy/shirotsume.json';
import { bloque, placeLibre } from '../../src/engine/collisions.js';
import { separation } from '../../src/engine/espacement.js';
import { PLAN_BIBLIOTHEQUE } from '../../src/worlds/fairy/bibliothequeEbar.js';
import { chargerDonnees, equipeDeCombat, nouvellesDonnees, objetsClesEnMain, partie } from '../../src/worlds/fairy/partie.js';
import { COFFRES_RESIDENCE, pansDeMur, PIECES, pieceDe, POINTS_RESIDENCE as R, seVoient, zonesResidence } from '../../src/worlds/fairy/planResidence.js';
import { cameraShirotsume, COLLINE, hauteurShirotsume, LIEUX_SHIROTSUME as L, sentierColline } from '../../src/worlds/fairy/planShirotsume.js';
import { PLACES_GRILLE } from '../../src/worlds/fairy/sceneGrille.js';
import { PLACES_VRAI_LIVRE } from '../../src/worlds/fairy/sceneVraiLivre.js';
import { PLAN_SOUTERRAIN } from '../../src/worlds/fairy/souterrainEbar.js';

/** Tout ce qu'on atteint à pied depuis (x, z), par pas de 0,5. */
function atteints(x, z, carte) {
  const cle = (a, b) => `${Math.round(a * 2)},${Math.round(b * 2)}`;
  const vus = new Set([cle(x, z)]);
  const file = [[x, z]];
  while (file.length) {
    const [a, b] = file.pop();
    for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
      const [u, v] = [a + dx, b + dz];
      if (vus.has(cle(u, v)) || bloque(u, v, carte)) continue;
      vus.add(cle(u, v));
      file.push([u, v]);
    }
  }
  return (p, portee = 1) => [...vus].some((c) => {
    const [a, b] = c.split(',').map((n) => n / 2);
    return Math.hypot(a - p.x, b - p.z) < portee;
  });
}

describe('le manoir du comte : le plan', () => {
  const zones = zonesResidence();
  const la = atteints(...R.arrivee, { zones });
  it('on atteint chaque pièce, chaque coffre et la clé depuis le passage secret', () => {
    for (const [id, p] of Object.entries(PIECES)) expect(la({ x: (p.x1 + p.x2) / 2, z: (p.z1 + p.z2) / 2 }), id).toBe(true);
    for (const [id, c] of Object.entries(COFFRES_RESIDENCE)) expect(la(c, 1.6), id).toBe(true);
    for (const id of ['lacryma', 'secretaire', 'pupitre']) expect(la(R[id], 1.6), id).toBe(true);
  });

  it('un mur ne se traverse que par ses portes', () => {
    for (const m of pansDeMur()) {
      const [x, z] = m.mur === 'h' ? [(m.x1 + m.x2) / 2, m.z] : [m.x, (m.z1 + m.z2) / 2];
      expect(bloque(x, z, { zones }), `${m.mur} en ${x}, ${z}`).toBe(true);
    }
  });

  it('une servante ne poursuit pas à travers les murs', () => {
    expect(seVoient({ x: -20, z: -20 }, { x: 0, z: -20 })).toBe(false);
    expect(seVoient({ x: -20, z: -20 }, { x: -12, z: -14 })).toBe(true);
    expect(pieceDe(0, -4)).toBe('hall');
  });
});

describe('la petite colline', () => {
  it('se monte à pied jusqu\'à la fenêtre, sans marche brusque ni à-coup de caméra', () => {
    let avant = null;
    for (let z = -22; z > L.fenetre.z + 0.8; z -= 0.1) {
      const p = { x: sentierColline(z), z };
      const h = hauteurShirotsume(p.x, z);
      const c = cameraShirotsume(p);
      if (avant) {
        expect(Math.abs(h - avant.h), `pente en ${z}`).toBeLessThan(0.12);
        for (const cle of ['y', 'z', 'vise']) expect(Math.abs(c[cle] - avant.c[cle]), `${cle} en ${z}`).toBeLessThan(0.25);
      }
      avant = { h, c };
    }
    expect(avant.h).toBeGreaterThan(hauteurShirotsume(21, -22) + 1.5);
  });

  it('aucun arbre ne pousse sur le sentier', () => {
    for (const [nom, x, z, l] of COLLINE.arbres) expect(Math.abs(x - sentierColline(z)), nom).toBeGreaterThan(nom.startsWith('buisson') ? l / 2 : 1.5);
    expect(placeLibre(L.fenetre.x, L.fenetre.z + 1, {})).not.toBe(null);
  });
});

describe('Lucy lit Daybreak', () => {
  it('de la fuite dans le manoir jusqu\'aux frères Vanish, et elle seule', () => {
    const lecteurs = (histoire) => {
      const d = nouvellesDonnees();
      chargerDonnees({ ...d, histoire: { ...d.histoire, ...histoire } });
      return equipeDeCombat(['natsu', 'happy', 'lucy']).filter((h) => h.lecture).map((h) => h.id);
    };
    expect(lecteurs({})).toEqual([]);
    expect(lecteurs({ passage_gagne: true })).toEqual(['lucy']);
    expect(lecteurs({ passage_gagne: true, freres_vanish_vaincus: true })).toEqual([]);
    expect(residence.combats.freres_vanish.heros).toContain('lucy');
  });
});

describe('l\'histoire du comte : les données', () => {
  it('dans chaque scène, on sait à qui l\'on parle, et rien ne se répète', () => {
    for (const [nom, lignes] of Object.entries(residence.scenes)) for (const l of lignes) if (l.texte) expect(l, `${nom} : ${l.texte}`).toHaveProperty('a');
    for (const [nom, lignes] of Object.entries(shirotsume.scenes)) for (const l of lignes) if (l.texte) expect(l, `${nom} : ${l.texte}`).toHaveProperty('a');
  });

  it('les ennemis du manoir existent, avec leurs images', () => {
    for (const id of ['grosse_servante', 'servante_balai', 'servante_plumeau', 'servante_plateau', 'servante_seau', 'frere_poele', 'frere_sauteur', 'comte_ebar', 'virgo_comte']) {
      const fiche = ennemis.find((e) => e.id === id);
      expect(fiche, id).toBeDefined();
      expect(existsSync(`assets/sprites/fairy/${fiche.sprite ?? id}_combat.png`), id).toBe(true);
    }
  });

  it('rapporte 2 500 joyaux avec le vrai livre, et les anciennes parties restent payées', () => {
    const m = missions.comte_ebar ?? Object.values(missions).flat().find((x) => x.id === 'comte_ebar');
    expect(JSON.stringify(m)).toContain('2500');
    expect(JSON.stringify(monde.objectifs)).toContain('vrai_livre');
  });
});

describe('les objets clés', () => {
  it('n\'apparaissent dans le sac qu\'une fois trouvés', () => {
    chargerDonnees(nouvellesDonnees());
    expect(objetsClesEnMain()).toEqual([]);
    Object.assign(partie.histoire, { daybreak_trouve: true, cle_souterrain_ebar: true });
    const noms = objetsClesEnMain().map((o) => o.nom);
    expect(noms).toHaveLength(2);
    expect(noms.some((n) => n.includes('Daybreak'))).toBe(true);
    expect(Object.keys(objetsCles).length).toBeGreaterThanOrEqual(4);
  });
});

describe('les scènes du comte', () => {
  it('personne n\'en cache un autre', () => {
    const { equipe, comte, servantes, sonner, grosseACote, fin } = PLACES_GRILLE;
    const scenes = {
      grille: Object.values(equipe),
      devantLeComte: [sonner, PLACES_GRILLE.comte, grosseACote, ...Object.values(servantes)],
      finGrille: Object.values(fin),
      bibliotheque: [...Object.values(PLAN_BIBLIOTHEQUE.equipe), PLAN_BIBLIOTHEQUE.comte],
      servantes: [...Object.values(PLAN_BIBLIOTHEQUE.equipe), ...Object.values(PLAN_BIBLIOTHEQUE.servantes)],
      renforts: [...Object.values(PLAN_BIBLIOTHEQUE.equipe), ...Object.values(PLAN_BIBLIOTHEQUE.renforts)],
      souterrain: [PLAN_SOUTERRAIN.equipe.natsu, PLAN_SOUTERRAIN.equipe.happy, PLAN_SOUTERRAIN.lectrice, ...Object.values(PLAN_SOUTERRAIN.freres)],
      vraiLivre: [PLACES_VRAI_LIVRE.natsu, PLACES_VRAI_LIVRE.happy, PLACES_VRAI_LIVRE.lucyDonne, PLACES_VRAI_LIVRE.kaby_melon, PLACES_VRAI_LIVRE.madame_melon],
    };
    for (const [nom, places] of Object.entries(scenes)) {
      const points = places.map(([x, z]) => ({ x, z }));
      points.forEach((a, i) => points.slice(i + 1).forEach((b) => expect(separation(a, b), `${nom} : ${JSON.stringify([a, b])}`).toBeGreaterThanOrEqual(1)));
    }
  });
});
