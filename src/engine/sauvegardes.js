/**
 * Sauvegardes des parties, dans le navigateur (localStorage) en attendant les comptes Supabase.
 * Chaque partie (solo ou à 2) a sa propre sauvegarde ; à 2, c'est l'hôte qui la garde.
 *
 * Partie : { id, monde, nom, mode: 'solo'|'duo', creee, modifiee, donnees, roles?, invite? }
 * invite : partie d'un ami, rejointe par son lien. Ce n'est qu'une copie : la vraie est chez l'hôte.
 * `stockage` est injectable pour les tests (par défaut : localStorage).
 */

const CLE = 'pingouin-braise:parties';

function stockageParDefaut() {
  return typeof localStorage === 'undefined' ? null : localStorage;
}

/** Identifiant court, sûr dans une adresse (sert aussi au lien d'invitation). */
export function nouvelIdentifiant(hasard = Math.random) {
  const lettres = 'abcdefghijkmnopqrstuvwxyz23456789';
  let id = '';
  for (let i = 0; i < 10; i++) id += lettres[Math.floor(hasard() * lettres.length)];
  return id;
}

export function listerParties(monde, stockage = stockageParDefaut()) {
  if (!stockage) return [];
  try {
    const toutes = JSON.parse(stockage.getItem(CLE) ?? '[]');
    return toutes.filter((p) => p.monde === monde).sort((a, b) => b.modifiee - a.modifiee);
  } catch {
    return [];
  }
}

function ecrire(toutes, stockage) {
  stockage?.setItem(CLE, JSON.stringify(toutes));
}

function lireTout(stockage) {
  try {
    return JSON.parse(stockage?.getItem(CLE) ?? '[]');
  } catch {
    return [];
  }
}

export function creerPartie({ monde, nom, mode, donnees, id = nouvelIdentifiant() }, stockage = stockageParDefaut()) {
  const maintenant = Date.now();
  const partie = { id, monde, nom, mode, creee: maintenant, modifiee: maintenant, donnees };
  ecrire([...lireTout(stockage), partie], stockage);
  return partie;
}

export function enregistrerPartie(id, changements, stockage = stockageParDefaut()) {
  const toutes = lireTout(stockage);
  const i = toutes.findIndex((p) => p.id === id);
  if (i < 0) return null;
  toutes[i] = { ...toutes[i], ...changements, modifiee: Date.now() };
  ecrire(toutes, stockage);
  return toutes[i];
}

/**
 * L'invité garde une copie de la partie de son ami, pour la retrouver dans sa liste et la rejoindre sans le lien.
 * Une partie créée dans ce navigateur n'est jamais remplacée.
 */
export function garderPartieAmi({ id, monde, nom, donnees }, stockage = stockageParDefaut()) {
  const deja = chargerPartie(id, stockage);
  if (deja && !deja.invite) return null;
  if (!deja) creerPartie({ id, monde, nom, mode: 'duo', donnees }, stockage);
  return enregistrerPartie(id, { nom, donnees, invite: true }, stockage);
}

export function chargerPartie(id, stockage = stockageParDefaut()) {
  return lireTout(stockage).find((p) => p.id === id) ?? null;
}

export function supprimerPartie(id, stockage = stockageParDefaut()) {
  ecrire(
    lireTout(stockage).filter((p) => p.id !== id),
    stockage,
  );
}

/**
 * Copie une partie (même monde, même mode, mêmes données) sous un nouveau nom :
 * « <nom> (copie) » par défaut. Renvoie la copie, ou null si la partie n'existe pas.
 */
export function copierPartie(id, nom, stockage = stockageParDefaut()) {
  const source = chargerPartie(id, stockage);
  if (!source) return null;
  const copie = creerPartie(
    { monde: source.monde, mode: source.mode, nom: nom || `${source.nom} (copie)`, donnees: JSON.parse(JSON.stringify(source.donnees ?? null)) },
    stockage,
  );
  if (source.roles) return enregistrerPartie(copie.id, { roles: { ...source.roles } }, stockage);
  return copie;
}
