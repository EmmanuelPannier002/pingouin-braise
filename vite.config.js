import { defineConfig } from 'vite';

// Chemins relatifs : le jeu marche aussi bien sous /pingouin-braise/ (GitHub Pages) qu'en local.
export default defineConfig({
  base: './',
  // Three.js pèse à lui seul ~550 ko : c'est normal.
  build: { chunkSizeWarningLimit: 800 },
  test: {
    include: ['tests/**/*.test.js'],
    environment: 'node',
  },
});
