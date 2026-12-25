import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pochetteRepond } from './pochette.mjs';

/** Réponses servies dans l'ordre : un statut, ou une erreur réseau. */
const serveur = (...reponses) => {
  let appels = 0;
  const demander = async () => {
    const r = reponses[Math.min(appels++, reponses.length - 1)];
    if (r instanceof Error) throw r;
    return { status: r, ok: r >= 200 && r < 300 };
  };
  return { demander, attendre: async () => {}, appels: () => appels };
};
const URL_ = 'https://coverartarchive.org/release-group/x/front-250';

test('une coupure puis une panne ne font pas perdre la pochette', async () => {
  const s = serveur(new Error('ECONNRESET'), 503, 307);
  assert.equal(await pochetteRepond(URL_, s), true);
  assert.equal(s.appels(), 3);
});

test('404 : pas de pochette, sans insister', async () => {
  const s = serveur(404);
  assert.equal(await pochetteRepond(URL_, s), false);
  assert.equal(s.appels(), 1);
});

test('toujours en panne : inconnu, pas « non »', async () => {
  const s = serveur(503);
  assert.equal(await pochetteRepond(URL_, s), null);
  assert.equal(s.appels(), 4);
});
