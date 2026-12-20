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

async function transportPeer(role, idPartie, signaler) {
  const { Peer } = await import('peerjs');
  let connexion = null;
  let ferme = false;
  const brancher = (c) => {
    connexion = c;
    c.on('open', () => signaler('connecte'));
    c.on('data', (m) => signaler('message', m));
    c.on('close', () => {
      if (connexion === c) connexion = null;
      signaler('deconnecte');
      if (role === 'invite' && !ferme) setTimeout(rejoindre, 2000);
    });
    c.on('error', (e) => signaler('erreur', e));
  };
  const idHote = `${PREFIXE_PAIR}${idPartie}`;
  const pair = role === 'hote' ? new Peer(idHote) : new Peer();
  const rejoindre = () => {
    if (ferme || pair.destroyed) return;
    brancher(pair.connect(idHote, { reliable: true }));
  };
  pair.on('error', (e) => {
    signaler('erreur', e);
    // L'hôte n'est pas (encore) là : on réessaie un peu plus tard.
    if (role === 'invite' && e.type === 'peer-unavailable' && !ferme) setTimeout(rejoindre, 3000);
  });
  pair.on('disconnected', () => !ferme && pair.reconnect());
  if (role === 'hote') {
    pair.on('open', () => signaler('pret'));
    pair.on('connection', (c) => {
      // Un seul ami à la fois : un nouvel arrivant remplace l'ancien (rechargement de page…).
      connexion?.close();
      brancher(c);
    });
  } else {
    pair.on('open', () => {
      signaler('pret');
      rejoindre();
    });
  }
  return {
    envoyer: (m) => connexion?.open && connexion.send(m),
    fermer: () => {
      ferme = true;
      connexion?.close();
      pair.destroy();
    },
  };
}

/**
 * @param {{ role: 'hote'|'invite', idPartie: string, local?: boolean }} o
 */
export async function creerReseau({ role, idPartie, local = false }) {
  const abonnes = {};
  const enAttente = {};
  const surEtat = new Set();
  const etat = { connecte: false, pret: false, erreur: null };

  function livrer(m) {
    const fns = abonnes[m.type];
    if (fns?.size) for (const fn of fns) fn(m.donnees);
    else (enAttente[m.type] ??= []).push(m.donnees);
  }

  const signaler = (quoi, m) => {
    if (quoi === 'message') return livrer(m);
    if (quoi === 'connecte') etat.connecte = true;
    if (quoi === 'deconnecte') etat.connecte = false;
    if (quoi === 'pret') etat.pret = true;
    if (quoi === 'erreur') etat.erreur = m?.type ?? String(m);
    for (const fn of surEtat) fn({ ...etat }, quoi);
  };

  const transport = local ? transportLocal(role, idPartie, signaler) : await transportPeer(role, idPartie, signaler);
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
    /** S'abonne à un type de message ; renvoie la fonction pour se désabonner. */
    sur(type, fn) {
      (abonnes[type] ??= new Set()).add(fn);
      const file = enAttente[type];
      if (file?.length) {
        delete enAttente[type];
        for (const d of file) fn(d);
      }
      return () => abonnes[type].delete(fn);
    },
    /** Attend le prochain message d'un type (en prenant d'abord ceux déjà reçus). */
    attendre(type, filtre = () => true) {
      const file = enAttente[type] ?? [];
      const i = file.findIndex(filtre);
      if (i >= 0) return Promise.resolve(file.splice(i, 1)[0]);
      return new Promise((resoudre) => {
        const fn = (d) => {
          if (!filtre(d)) return;
          abonnes[type].delete(fn);
          resoudre(d);
        };
        (abonnes[type] ??= new Set()).add(fn);
      });
    },
    /** Change d'état (connecté, déconnecté…) : fn({ connecte, pret, erreur }, quoi). */
    surEtat(fn) {
      surEtat.add(fn);
      return () => surEtat.delete(fn);
    },
    fermer() {
      transport.fermer();
    },
  };
}
