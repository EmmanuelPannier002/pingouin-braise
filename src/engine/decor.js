/**
 * Éléments de décor 3D réutilisables (formes simples, textures pixel art générées en code).
 */
import * as THREE from 'three';

function aleatoire(graine) {
  let s = graine;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** Texture pixel art de sol : herbe, terre ou pavés. */
export function textureSol(type = 'herbe', taille = 64, graine = 7) {
  const c = document.createElement('canvas');
  c.width = c.height = taille;
  const ctx = c.getContext('2d');
  const hasard = aleatoire(graine);
  const palettes = {
    herbe: ['#3f7a3a', '#4a8a40', '#36693a', '#5a9a48', '#2f5e33'],
    terre: ['#8a6a48', '#7a5c3e', '#957552', '#6b4f36'],
    pave: ['#8b8a90', '#7a7980', '#9a99a0', '#6b6a70'],
  };
  const pal = palettes[type];
  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, taille, taille);
  for (let i = 0; i < taille * taille * 0.35; i++) {
    ctx.fillStyle = pal[Math.floor(hasard() * pal.length)];
    ctx.fillRect(Math.floor(hasard() * taille), Math.floor(hasard() * taille), 1 + Math.floor(hasard() * 2), 1);
  }
  if (type === 'pave') {
    ctx.fillStyle = '#4e4d54';
    for (let y = 0; y < taille; y += 16) {
      ctx.fillRect(0, y, taille, 1);
      const decal = (y / 16) % 2 ? 8 : 0;
      for (let x = decal; x < taille; x += 16) ctx.fillRect(x, y, 1, 16);
    }
  }
  if (type === 'herbe') {
    // Petites fleurs.
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = ['#f5e663', '#f2f2f2', '#e86a8a'][i % 3];
      ctx.fillRect(Math.floor(hasard() * taille), Math.floor(hasard() * taille), 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function sol(largeur, profondeur, type = 'herbe', repetition = 1) {
  const tex = textureSol(type);
  tex.repeat.set((largeur / 4) * repetition, (profondeur / 4) * repetition);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(largeur, profondeur), new THREE.MeshLambertMaterial({ map: tex }));
  m.rotation.x = -Math.PI / 2;
  m.receiveShadow = true;
  return m;
}

const materiauPlat = (couleur) => new THREE.MeshLambertMaterial({ color: couleur, flatShading: true });

export function arbre(echelle = 1, teinte = '#2f6b3a') {
  const g = new THREE.Group();
  const tronc = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.4, 6), materiauPlat('#5b3a24'));
  tronc.position.y = 0.7;
  g.add(tronc);
  const feuillage = materiauPlat(teinte);
  [
    [0, 1.9, 0, 1.0],
    [0, 2.6, 0, 0.8],
    [0, 3.2, 0, 0.55],
  ].forEach(([x, y, z, r]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r * 1.2, 1.2, 7), feuillage);
    c.position.set(x, y, z);
    g.add(c);
  });
  g.scale.setScalar(echelle);
  g.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return g;
}

export function rocher(echelle = 1, couleur = '#7d7c86') {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 0), materiauPlat(couleur));
  m.scale.set(echelle, echelle * 0.7, echelle);
  m.position.y = 0.3 * echelle;
  m.rotation.y = echelle * 3;
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function pilier(hauteur = 3, couleur = '#a59f92', casse = false) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.9), materiauPlat(couleur));
  base.position.y = 0.15;
  const fut = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, hauteur, 8), materiauPlat(couleur));
  fut.position.y = hauteur / 2 + 0.3;
  g.add(base, fut);
  if (!casse) {
    const chap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.9), materiauPlat(couleur));
    chap.position.y = hauteur + 0.45;
    g.add(chap);
  }
  g.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return g;
}

/** Lanterne avec une vraie lumière ponctuelle chaude. */
export function lanterne(couleur = 0xffb36b, intensite = 6) {
  const g = new THREE.Group();
  const poteau = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2, 6), materiauPlat('#3b2a1e'));
  poteau.position.y = 1;
  const cage = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.38, 0.3),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(couleur).multiplyScalar(2.2) }),
  );
  cage.position.y = 2.15;
  const lumiere = new THREE.PointLight(couleur, intensite, 7, 1.6);
  lumiere.position.y = 2.15;
  g.add(poteau, cage, lumiere);
  g.userData.lumiere = lumiere;
  return g;
}

/**
 * Particules flottantes (lucioles, poussière, braises) dans une boîte.
 * Renvoie un objet avec mettreAJour(dt).
 */
export function particulesFlottantes({ nombre = 60, boite = [20, 4, 20], centre = [0, 1.5, 0], couleur = 0xffe8a0, taille = 0.08 } = {}) {
  const positions = new Float32Array(nombre * 3);
  const phases = new Float32Array(nombre);
  for (let i = 0; i < nombre; i++) {
    positions[i * 3] = centre[0] + (Math.random() - 0.5) * boite[0];
    positions[i * 3 + 1] = centre[1] + (Math.random() - 0.5) * boite[1];
    positions[i * 3 + 2] = centre[2] + (Math.random() - 0.5) * boite[2];
    phases[i] = Math.random() * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: new THREE.Color(couleur).multiplyScalar(2),
    size: taille,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  let temps = 0;
  return {
    objet: points,
    mettreAJour(dt) {
      temps += dt;
      const p = geo.attributes.position.array;
      for (let i = 0; i < nombre; i++) {
        p[i * 3 + 1] += Math.sin(temps * 0.8 + phases[i]) * dt * 0.15;
        p[i * 3] += Math.cos(temps * 0.5 + phases[i]) * dt * 0.1;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 0.65 + Math.sin(temps * 2) * 0.2;
    },
  };
}

/**
 * Gerbe de particules ponctuelle (impact de magie). Se retire toute seule.
 * Renvoie une promesse résolue quand elle a disparu.
 */
export function gerbe(scene, animateur, position, { couleur = 0xffaa33, nombre = 40, vitesse = 3, duree = 0.7, taille = 0.18, gravite = -2 } = {}) {
  const positions = new Float32Array(nombre * 3);
  const vitesses = [];
  for (let i = 0; i < nombre; i++) {
    positions.set([position.x, position.y, position.z], i * 3);
    const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.2, Math.random() - 0.5).normalize();
    vitesses.push(dir.multiplyScalar(vitesse * (0.4 + Math.random() * 0.6)));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: new THREE.Color(couleur).multiplyScalar(2.5),
    size: taille,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);
  let precedent = 0;
  return animateur
    .interpoler(
      duree,
      (t) => {
        const dt = (t - precedent) * duree;
        precedent = t;
        const p = geo.attributes.position.array;
        for (let i = 0; i < nombre; i++) {
          vitesses[i].y += gravite * dt;
          p[i * 3] += vitesses[i].x * dt;
          p[i * 3 + 1] += vitesses[i].y * dt;
          p[i * 3 + 2] += vitesses[i].z * dt;
        }
        geo.attributes.position.needsUpdate = true;
        mat.opacity = 1 - t;
      },
      (t) => t,
    )
    .then(() => {
      scene.remove(points);
      geo.dispose();
      mat.dispose();
    });
}

/** Lumières d'ambiance HD-2D : soleil chaud avec ombres + ciel froid. */
export function eclairage(scene, { soleil = 0xffe2b0, ciel = 0x8fb6ff, solCouleur = 0x3a2a20, intensiteSoleil = 2.2, position = [6, 12, 8] } = {}) {
  const hemi = new THREE.HemisphereLight(ciel, solCouleur, 0.9);
  const dir = new THREE.DirectionalLight(soleil, intensiteSoleil);
  dir.position.set(...position);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  const c = dir.shadow.camera;
  c.left = -14;
  c.right = 14;
  c.top = 14;
  c.bottom = -14;
  c.near = 1;
  c.far = 50;
  dir.shadow.bias = -0.0005;
  scene.add(hemi, dir, dir.target);
  return { hemi, soleil: dir };
}

/** Texture pixel art d'intérieur : parquet, briques ou lambris (planches verticales). */
export function textureInterieur(type = 'parquet', graine = 11) {
  const taille = 64;
  const c = document.createElement('canvas');
  c.width = c.height = taille;
  const ctx = c.getContext('2d');
  const hasard = aleatoire(graine);
  const palettes = {
    parquet: ['#9a6a3e', '#8c5f36', '#a8774a', '#7e5430'],
    brique: ['#9c5a44', '#8e503c', '#a8664e', '#7f4734'],
    lambris: ['#6e4426', '#653d22', '#7a4c2c', '#5a361e'],
  };
  const pal = palettes[type];
  ctx.fillStyle = pal[0];
  ctx.fillRect(0, 0, taille, taille);
  if (type === 'parquet') {
    // Lames de 8 px, décalées.
    for (let y = 0; y < taille; y += 8) {
      const decal = Math.floor(hasard() * 32);
      for (let x = -decal; x < taille; x += 32) {
        ctx.fillStyle = pal[Math.floor(hasard() * pal.length)];
        ctx.fillRect(x, y, 32, 8);
        ctx.fillStyle = '#5a3a20';
        ctx.fillRect(x, y, 1, 8);
      }
      ctx.fillStyle = '#5a3a20';
      ctx.fillRect(0, y + 7, taille, 1);
    }
  } else if (type === 'brique') {
    for (let y = 0; y < taille; y += 8) {
      const decal = (y / 8) % 2 ? 8 : 0;
      for (let x = -decal; x < taille; x += 16) {
        ctx.fillStyle = pal[Math.floor(hasard() * pal.length)];
        ctx.fillRect(x, y, 16, 8);
        ctx.fillStyle = '#d8c8b0';
        ctx.fillRect(x, y, 1, 8);
      }
      ctx.fillStyle = '#d8c8b0';
      ctx.fillRect(0, y + 7, taille, 1);
    }
  } else {
    for (let x = 0; x < taille; x += 8) {
      ctx.fillStyle = pal[Math.floor(hasard() * pal.length)];
      ctx.fillRect(x, 0, 8, taille);
      ctx.fillStyle = '#3e2614';
      ctx.fillRect(x + 7, 0, 1, taille);
    }
  }
  // Grain.
  for (let i = 0; i < 300; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.05 + hasard() * 0.08})`;
    ctx.fillRect(Math.floor(hasard() * taille), Math.floor(hasard() * taille), 1 + Math.floor(hasard() * 3), 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Simple boîte posée par son centre, avec ombres. `matiere` : couleur ou matériau Three.js. */
export function boite(largeur, hauteur, profondeur, matiere) {
  const materiau = matiere instanceof THREE.Material ? matiere : materiauPlat(matiere);
  const m = new THREE.Mesh(new THREE.BoxGeometry(largeur, hauteur, profondeur), materiau);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function tonneau(echelle = 1, couleur = '#7a4a28') {
  const g = new THREE.Group();
  const corps = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.0, 10), materiauPlat(couleur));
  corps.position.y = 0.5;
  const cercle = materiauPlat('#3a3a40');
  [0.15, 0.85].forEach((y) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 10), cercle);
    c.position.y = y;
    g.add(c);
  });
  g.add(corps);
  g.scale.setScalar(echelle);
  g.traverse((o) => {
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return g;
}
