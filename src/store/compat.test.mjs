import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL, artistNamesOf } from '../data/index.js';
import { compatibilite, labelOf } from './compat.js';

const [a, b, c, d] = Object.keys(AL).map(i => 'a:' + i);
const lui = notes => Object.entries(notes).map(([k, v]) => ({ k, v }));

test('rien en commun : pas de score inventé', () => {
  const r = compatibilite({ [a]: 5 }, lui({ [b]: 5 }));
  assert.equal(r.n, 0);
  assert.equal(r.score, null);
});

test('pas de score sous trois titres en commun', () => {
  const r = compatibilite({ [a]: 5, [b]: 4 }, lui({ [a]: 5, [b]: 4 }));
  assert.equal(r.n, 2);
  assert.equal(r.score, null);
  assert.equal(r.ecart, 0);
});

test('mêmes notes : 100 % ; trois points d’écart ou plus : 0 %', () => {
  const miennes = { [a]: 5, [b]: 4, [c]: 2 };
  assert.equal(compatibilite(miennes, lui(miennes)).score, 100);
  assert.equal(compatibilite({ [a]: 5, [b]: 5, [c]: 5 }, lui({ [a]: 2, [b]: 1, [c]: 0.5 })).score, 0);
});

test('écart moyen, accords, désaccords et notes retirées', () => {
  const r = compatibilite({ [a]: 5, [b]: 3, [c]: 1, [d]: 0 }, lui({ [a]: 5, [b]: 4.5, [c]: 4, [d]: 3 }));
  assert.equal(r.n, 3);
  assert.equal(r.ecart, 1.5);
  assert.deepEqual(
    r.accords.map(x => x.k),
    [a]
  );
  assert.deepEqual(
    r.desaccords.map(x => x.k),
    [c, b]
  );
  assert.equal(r.pochettes.length, 3);
});

test('artistes partagés : notés 4 ou plus des deux côtés, même sur des disques différents', () => {
  const nom = artistNamesOf(a.slice(2))[0];
  const autre = Object.keys(AL).find(i => 'a:' + i !== a && artistNamesOf(i).includes(nom));
  assert.ok(autre, 'il faut deux disques du même artiste');
  assert.deepEqual(compatibilite({ [a]: 4 }, lui({ ['a:' + autre]: 5 })).artistes, [nom]);
  assert.deepEqual(compatibilite({ [a]: 3.5 }, lui({ ['a:' + autre]: 5 })).artistes, []);
});

test('labels du plus proche au plus éloigné', () => {
  assert.deepEqual([100, 85, 84, 70, 50, 49, 0].map(labelOf), [
    'Même oreille',
    'Même oreille',
    'Frères de platine',
    'Frères de platine',
    'Goûts complémentaires',
    'Chacun son délire',
    'Chacun son délire',
  ]);
});

test('les artistes aimés en commun pèsent dans le score, le même des deux côtés', () => {
  const miennes = { [a]: 5, [b]: 3, [c]: 3 },
    siennes = { [a]: 4, [b]: 3, [c]: 3 };
  const un = compatibilite(miennes, lui(siennes)).score;
  assert.equal(un, compatibilite(siennes, lui(miennes)).score);
});
