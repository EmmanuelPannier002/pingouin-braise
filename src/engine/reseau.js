/**
 * Réseau pour jouer à 2 : les deux navigateurs se parlent directement (WebRTC, via PeerJS).
 * Le service gratuit de PeerJS (0.peerjs.com) sert seulement à les mettre en relation ;
 * ensuite, tout passe de navigateur à navigateur. Le navigateur de l'hôte fait autorité.
 *
 * Pour tester sur un seul ordinateur sans Internet : ajouter `&reseau=local` à l'adresse
 * (les deux onglets se parlent alors par un BroadcastChannel).
 *
 * Messages : { type, donnees }. `sur(type, fn)` s'abonne ; les messages reçus avant qu'on
 * s'y abonne sont gardés (file d'attente) et livrés au premier abonné.
 */

export const PREFIXE_PAIR = 'pingouin-braise-';

/** Adresse à envoyer à l'ami pour qu'il rejoigne la partie. */
export function lienInvitation(monde, idPartie, { local = false } = {}) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('monde', monde);
  url.searchParams.set('rejoindre', idPartie);
  if (local) url.searchParams.set('reseau', 'local');
  return url.toString();
}

function transportLocal(role, idPartie, signaler) {
  const canal = new BroadcastChannel(`${PREFIXE_PAIR}${idPartie}`);
  const moi = role;
  canal.onmessage = (e) => {
    const m = e.data;
    if (m.de === moi) return;
    if (m.type === '__bonjour') {
      canal.postMessage({ de: moi, type: '__present' });
      signaler('connecte');
    } else if (m.type === '__present') signaler('connecte');
    else if (m.type === '__au_revoir') signaler('deconnecte');
    else signaler('message', m);
  };
  canal.postMessage({ de: moi, type: '__bonjour' });
  return {
    envoyer: (m) => canal.postMessage({ de: moi, ...m }),
    fermer: () => {
      canal.postMessage({ de: moi, type: '__au_revoir' });
      canal.close();
    },
  };
}

/** Toutes les 2 s, on vérifie la connexion et on répare ce qui est cassé. */
const VEILLE = 2000;
/** Un essai de connexion sans réponse après ce temps est abandonné, puis relancé. */
const ESSAI_MAX = 10000;
/** Sans nouvelles de l'ami depuis ce temps (page fermée, ordinateur en veille) : il est déconnecté. */
const SILENCE_MAX = 15000;

/**
 * Une seule boucle (`veiller`) remet tout en marche, quelle que soit la panne : service de mise en relation
 * perdu, adresse de l'hôte encore prise par son ancienne page, ami pas encore là, connexion qui ne répond pas.
 */
async function transportPeer(role, idPartie, signaler) {
  const { Peer } = await import('peerjs');
  const hote = role === 'hote';
  const idHote = `${PREFIXE_PAIR}${idPartie}`;
  // En développement : VITE_PAIRS=9000 utilise un service PeerJS lancé sur cet ordinateur (`npx peerjs --port 9000`).
  const local = import.meta.env?.DEV && import.meta.env.VITE_PAIRS;
  const options = local ? { host: 'localhost', port: Number(local), path: '/', secure: false } : {};
  let pair = null;
  let ouvertA = 0; // début de l'essai en cours auprès du service
  let connexion = null; // celle qui marche
  let essai = null; // { c, depuis } : l'invité appelle l'hôte
  let vuA = 0;
  let bat = false; // l'autre envoie des signes de vie
  let ferme = false;

  const perdre = () => {
    if (!connexion) return;
    const c = connexion;
    connexion = null;
    c.close();
    signaler('deconnecte');
  };

  const brancher = (c) => {
    c.on('open', () => {
      if (ferme || (!hote && essai?.c !== c)) return c.close();
      if (connexion) {
        // Un seul ami à la fois : la nouvelle page remplace l'ancienne, qui ne doit pas revenir prendre la place.
        const ancienne = connexion;
        connexion = null;
        if (ancienne.open) ancienne.send({ type: '__remplace' });
        setTimeout(() => ancienne.close(), 500);
        signaler('deconnecte');
      }
      essai = null;
      connexion = c;
      vuA = Date.now();
      bat = false;
      signaler('connecte');
    });
    c.on('data', (m) => {
      if (c !== connexion) return;
      vuA = Date.now();
      if (m.type === '__ping') bat = true;
      else if (m.type === '__au_revoir') perdre();
      else if (m.type === '__remplace') {
        fermer();
        signaler('remplace');
      } else signaler('message', m);
    });
    c.on('close', () => {
      if (essai?.c === c) essai = null;
      if (c === connexion) perdre();
    });
    c.on('error', () => {
      if (essai?.c === c) essai = null;
    });
  };

  const rejoindre = () => {
    essai?.c.close();
    const c = pair.connect(idHote, { reliable: true });
    essai = c ? { c, depuis: Date.now() } : null;
    if (c) brancher(c);
  };

  const ouvrir = () => {
    pair?.destroy();
    essai = null;
    ouvertA = Date.now();
    const p = (pair = hote ? new Peer(idHote, options) : new Peer(options));
    p.on('open', () => {
      if (p !== pair) return;
      signaler('pret');
      if (!hote && !connexion) rejoindre();
    });
    p.on('error', (e) => {
      if (p !== pair) return;
      if (e.type === 'peer-unavailable') essai = null; // l'hôte n'est pas encore là
      if (!connexion) signaler('erreur', e);
    });
    if (hote) p.on('connection', brancher);
  };

  const veiller = () => {
    if (connexion) {
      if (connexion.open) connexion.send({ type: '__ping' });
      if (bat && Date.now() - vuA > SILENCE_MAX) perdre();
    }
    if (pair.destroyed) {
      // Refermer l'ancien service couperait la connexion à l'ami : on attend qu'elle soit perdue.
      if (!connexion) ouvrir();
    } else if (pair.disconnected) {
      ouvertA = Date.now();
      pair.reconnect();
    } else if (!pair.open) {
      if (!connexion && Date.now() - ouvertA > ESSAI_MAX) ouvrir();
    } else if (!hote && !connexion && (!essai || Date.now() - essai.depuis > ESSAI_MAX)) rejoindre();
  };

  // La même partie ouverte par l'hôte dans deux onglets : le dernier ouvert la garde.
  const onglets = hote && typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(`${idHote}-hote`) : null;
  if (onglets) {
    onglets.onmessage = () => {
      fermer();
      signaler('remplace');
    };
    onglets.postMessage('ouverte');
  }

  // Page fermée ou rechargée : l'autre le sait tout de suite, et l'adresse de l'hôte est libérée.
  const partir = () => {
    if (connexion?.open) connexion.send({ type: '__au_revoir' });
    pair.destroy();
  };
  addEventListener('pagehide', partir);

  function fermer() {
    if (ferme) return;
    ferme = true;
    clearInterval(minuteur);
    removeEventListener('pagehide', partir);
    onglets?.close();
    if (!connexion?.open) return pair.destroy();
    // Le dernier message (« fin ») doit avoir le temps de partir.
    connexion.send({ type: '__au_revoir' });
    connexion = null;
    setTimeout(() => pair.destroy(), 300);
  }

  ouvrir();
  const minuteur = setInterval(veiller, VEILLE);
  return {
    envoyer: (m) => connexion?.open && connexion.send(m),
    fermer,
  };
}

/**
 * Boîte aux lettres : un message va à ceux qui sont abonnés à son type, sinon au premier qui l'attend,
 * sinon il est gardé. Un message que personne ne voulait encore n'est jamais perdu.
 */
export function creerCourrier() {
  const abonnes = {};
  const attentes = {};
  const gardes = {};
  return {
    livrer({ type, donnees }) {
      if (abonnes[type]?.size) {
        for (const fn of [...abonnes[type]]) fn(donnees);
        return;
      }
      const i = (attentes[type] ?? []).findIndex((a) => a.filtre(donnees));
      if (i >= 0) attentes[type].splice(i, 1)[0].resoudre(donnees);
      else (gardes[type] ??= []).push(donnees);
    },
    /** S'abonne à un type de message ; renvoie la fonction pour se désabonner. */
    sur(type, fn) {
      (abonnes[type] ??= new Set()).add(fn);
      const file = gardes[type] ?? [];
      delete gardes[type];
      for (const d of file) fn(d);
      return () => abonnes[type].delete(fn);
    },
    /** Attend le prochain message d'un type (en prenant d'abord ceux déjà reçus). */
    attendre(type, filtre = () => true) {
      const file = gardes[type] ?? [];
      const i = file.findIndex(filtre);
      if (i >= 0) return Promise.resolve(file.splice(i, 1)[0]);
      return new Promise((resoudre) => (attentes[type] ??= []).push({ filtre, resoudre }));
    },
    /** Oublie les messages gardés et les attentes d'un type. */
    vider(type) {
      delete gardes[type];
      delete attentes[type];
    },
  };
}

/** Version du jeu (vite.config.js) : deux joueurs qui n'ont pas la même ne jouent pas le même combat. */
const VERSION = typeof __VERSION_JEU__ === 'undefined' ? 'dev' : __VERSION_JEU__;

/**
 * @param {{ role: 'hote'|'invite', idPartie: string, local?: boolean }} o
 */
export async function creerReseau({ role, idPartie, local = false }) {
  const courrier = creerCourrier();
  const surEtat = new Set();
  const etat = { connecte: false, pret: false, erreur: null, autreVersion: false };
  let transport = null;

  const signaler = (quoi, m) => {
    if (quoi === 'message' && m.type !== '__version') return courrier.livrer(m);
    if (quoi === 'message') {
      etat.autreVersion = m.donnees !== VERSION;
      quoi = 'version';
    }
    if (quoi === 'connecte') {
      etat.connecte = true;
      etat.erreur = null;
      transport?.envoyer({ type: '__version', donnees: VERSION });
    }
    if (quoi === 'deconnecte') etat.connecte = false;
    if (quoi === 'remplace') etat.connecte = false;
    if (quoi === 'pret') etat.pret = true;
    if (quoi === 'erreur') etat.erreur = m?.type ?? String(m);
    for (const fn of surEtat) fn({ ...etat }, quoi);
  };

  transport = local ? transportLocal(role, idPartie, signaler) : await transportPeer(role, idPartie, signaler);
  if (local) signaler('pret');

  return {
    role,
    idPartie,
    get connecte() {
      return etat.connecte;
    },
    get etat() {
      return { ...etat };
    },
    envoyer(type, donnees) {
      transport.envoyer({ type, donnees });
    },
    sur: courrier.sur,
    attendre: courrier.attendre,
    vider: courrier.vider,
    /** Change d'état : fn({ connecte, pret, erreur, autreVersion }, quoi). quoi : 'connecte', 'deconnecte', 'pret', 'erreur', 'version', 'remplace' (partie ouverte dans une autre page). */
    surEtat(fn) {
      surEtat.add(fn);
      return () => surEtat.delete(fn);
    },
    fermer() {
      transport.fermer();
    },
  };
}
