/**
 * Le petit sablier de l'ordre des tours : quand il passe, les effets à durée de tout le monde perdent 1
 * (voir src/combat/frise.js). Dessiné en code, en volume : bois doré, verre bombé, sable violet.
 */
let numero = 0;

export function creerJetonSablier() {
  const s = document.createElement('span');
  s.className = 'jeton-sablier';
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', 'Sablier');
  s.etat = {
    nom: 'Sablier',
    genre: 'neutre',
    aide: 'Quand il passe, les effets en cours perdent 1, pour l\'équipe comme pour les ennemis.',
    duree: 'Son rythme ne change jamais pendant le combat.',
  };
  const g = `sablier${(numero += 1)}`;
  const degrade = (id, couleurs) => `<linearGradient id="${g}${id}">${couleurs.map((c, i) => `<stop offset="${i / (couleurs.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const verre = 'M9 8H31C31 19 23 22 22 26C23 30 31 33 31 44H9C9 33 17 30 18 26C17 22 9 19 9 8Z';
  const socle = (y) => `<rect x="3" y="${y}" width="34" height="8" rx="2.5" fill="url(#${g}bois)" stroke="#2c1604" stroke-width="2"/>`;
  s.innerHTML = `<svg viewBox="0 0 40 52" aria-hidden="true"><defs>
    ${degrade('bois', ['#7a4a12', '#ffe9a3', '#e2a93a', '#6b3c0c'])}${degrade('verre', ['#7fd4ff', '#f2fcff', '#3b78c4'])}${degrade('sable', ['#c86bff', '#f3d4ff', '#7a28c9'])}
    <clipPath id="${g}forme"><path d="${verre}"/></clipPath></defs>
    <path d="${verre}" fill="url(#${g}verre)" fill-opacity="0.6" stroke="#17243f" stroke-width="2.5"/>
    <g clip-path="url(#${g}forme)" fill="url(#${g}sable)"><rect x="6" y="15" width="28" height="9"/><rect x="18.5" y="24" width="3" height="18"/><path d="M6 46V40Q20 29 34 40V46Z"/></g>
    ${socle(1)}${socle(43)}</svg>`;
  return s;
}
