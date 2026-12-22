import './style.css';
import { Jeu } from './engine/jeu.js';
import { habillerInterface } from './engine/habillageInterface.js';
import { habillerJauges } from './engine/jauges.js';
import { creerHub } from './hub/hub.js';
import { mondes } from './worlds/index.js';

const jeu = new Jeu({
  conteneur3d: document.getElementById('jeu'),
  ui: document.getElementById('ui'),
  voile: document.getElementById('voile'),
});

// Barres de vie et de mana en images (combat et menu).
habillerJauges();
// Parchemin, bordures dorées et gemmes (menu, fenêtres, écran de victoire).
habillerInterface();

function allerAuHub() {
  return jeu.changerScene((j) => creerHub(j, { entrerMonde }));
}

async function entrerMonde(idMonde) {
  const charger = mondes[idMonde];
  if (!charger) throw new Error(`Monde inconnu : ${idMonde}`);
  await jeu.changerScene(async (j) => {
    const monde = await charger();
    return monde.creerScene(j, { retourHub: allerAuHub });
  });
}

// Accès direct au combat pour tester : …/?monde=fairy
const parametres = new URLSearchParams(location.search);
if (parametres.get('monde')) entrerMonde(parametres.get('monde'));
else allerAuHub();
