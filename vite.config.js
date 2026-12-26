import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** Fichiers de public/ que le service worker garde aussi (ceux de dist/assets/ sont relevés à la construction). */
const PUBLICS = [
  'manifest.webmanifest',
  'favicon.svg',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

/** Écrit dist/sw.js : src/pwa/sw.js avec la liste des fichiers de cette construction et une version qui change avec eux. */
function serviceWorker() {
  return {
    name: 'verso-sw',
    apply: 'build',
    enforce: 'post', // après qu'index.html a reçu les noms des fichiers
    generateBundle(_, bundle) {
      // le détourage (des dizaines de Mo, chargé au clic) et la scène 3D du Disquaire (la pièce dessinée la remplace
      // hors ligne) restent hors de la liste
      const faits = Object.keys(bundle)
        .filter(f => /^assets\/.*\.(js|css|woff2|png)$/.test(f) && !/cutout|ort[.-]|World3D/.test(f))
        .filter(f => !bundle[f].moduleIds?.some(id => id.includes('/node_modules/three/')))
        .sort();
      const fichiers = ['/', ...[...faits, ...PUBLICS].map(f => '/' + f)];
      const version = createHash('sha256').update(fichiers.join()).update(String(bundle['index.html'].source));
      for (const f of PUBLICS) version.update(readFileSync(new URL('public/' + f, import.meta.url)));
      const source = readFileSync(new URL('src/pwa/sw.js', import.meta.url), 'utf8')
        .replace('/*FICHIERS*/ []', JSON.stringify(fichiers))
        .replace("/*VERSION*/ 'dev'", JSON.stringify(version.digest('hex').slice(0, 12)));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), serviceWorker()],
  // photos d'artistes déposées : lues à la construction (au lancement en développement), voir src/lib/artist-photo.js
  define: { __PHOTOS_DEPOSEES__: JSON.stringify(readdirSync(new URL('public/artistes', import.meta.url))) },
  worker: { format: 'es' }, // le détourage (src/lib/cutout.worker.js) charge son moteur en module
  optimizeDeps: { include: ['onnxruntime-web/wasm'] },
});
