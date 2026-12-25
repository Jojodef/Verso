import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const SITE = 'https://verso.example';
const source = readFileSync(new URL('../pwa/sw.js', import.meta.url), 'utf8').replace(
  '/*FICHIERS*/ []',
  '["/","/assets/index-a.js","/manifest.webmanifest"]'
);

/** Le service worker dans un bac à sable : rend ce qu'il répond à une demande (undefined = il n'y touche pas). */
function charger({ horsLigne = false } = {}) {
  const ecoutes = {};
  vm.runInNewContext(source, {
    self: { location: { origin: SITE }, addEventListener: (t, f) => (ecoutes[t] = f) },
    URL,
    Response: { error: () => 'erreur' },
    caches: { open: async () => ({ match: async chemin => 'gardé ' + chemin }) },
    fetch: async () => {
      if (horsLigne) throw new TypeError('hors ligne');
      return 'réseau';
    },
  });
  return (url, { method = 'GET', mode = 'cors' } = {}) => {
    let reponse;
    ecoutes.fetch({
      request: { method, mode, url: new URL(url, SITE).href },
      respondWith: r => (reponse = r),
    });
    return reponse;
  };
}

test('jamais Supabase, Deezer, /api/ ni un envoi', () => {
  const demander = charger();
  for (const url of [
    'https://abc.supabase.co/rest/v1/edits',
    'https://abc.supabase.co/auth/v1/token',
    'https://api.deezer.com/track/1',
    'https://cdn-images.dzcdn.net/images/cover/x.jpg',
    '/api/tiktok-lien?code=abc',
    '/assets/autre-b.js',
  ])
    assert.equal(demander(url), undefined, url);
  assert.equal(demander('/api/tiktok-lien', { mode: 'navigate' }), undefined);
  assert.equal(demander('/', { method: 'POST' }), undefined);
});

test('une page vient du réseau, et de la copie gardée seulement hors ligne', async () => {
  assert.equal(await charger()('/edits', { mode: 'navigate' }), 'réseau');
  assert.equal(await charger({ horsLigne: true })('/edits', { mode: 'navigate' }), 'gardé /');
});

test('un fichier de la liste vient de la copie gardée', async () => {
  assert.equal(await charger()('/assets/index-a.js'), 'gardé /assets/index-a.js');
  assert.equal(await charger()('/manifest.webmanifest'), 'gardé /manifest.webmanifest');
});
