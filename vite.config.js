import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    outDir: 'dist',
    target: 'es2022',
    rollupOptions: {
      input: { main: 'src/main.js', configurateur: 'src/v11/main.js', boutique: 'src/boutique-main.js', site: 'src/devis-main.js', recherche: 'src/recherche-main.js', remises: 'src/remises-main.js', 'fiche-produit': 'src/fiche-produit-main.js' },
      output: { entryFileNames: '[name].js', chunkFileNames: '[name].js' },
    },
  },
  // En dev, la page publiée sur webflow.io charge http://localhost:5173/src/main.js
  server: { cors: { origin: ['https://kapam.webflow.io'] } },
  test: { include: ['test/**/*.test.js'], testTimeout: 20000 },   // le parcours v11 complet frôle les 5 s par défaut sur une machine chargée
})
