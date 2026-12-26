import assert from 'node:assert/strict';
import test from 'node:test';
import { AL, S, artistIdsOf } from '../data/index.js';
import { albumsOf } from './selection.js';
import { AIME, MAX_RECO, aimesDesAmis, artistesAimes, recommander } from './reco.js';

const disque = k => (k[0] === 's' ? S[k.slice(2)].al : k.slice(2));
const nom = k => artistIdsOf(k.slice(2))[0];
const albumsDe = a => Object.keys(AL).filter(al => artistIdsOf(al).includes(a) && AL[al].kd !== 'Single');
// deux artistes avec plusieurs disques à eux seuls
const [A, B] = [...new Set(Object.keys(AL).map(al => artistIdsOf(al)[0]))].filter(
  a => albumsDe(a).filter(al => artistIdsOf(al).length === 1).length >= 4
);
const solo = a => albumsDe(a).filter(al => artistIdsOf(al).length === 1);

test('sans note ni ami : des incontournables, chacun sur un disque différent', () => {
  const l = recommander({ r: {} });
  assert.equal(l.length, MAX_RECO);
  assert.ok(l.every(x => x.why === 'classique'));
  assert.equal(new Set(l.map(x => disque(x.k))).size, l.length);
  const cl = new Set(albumsOf('cl'));
  assert.ok(l.every(x => cl.has(disque(x.k))));
  assert.ok(l.some(x => x.k[0] === 'a') && l.some(x => x.k[0] === 's'));
});

test('les artistes notés 4 et plus, le plus aimé d’abord', () => {
  const r = { ['a:' + solo(A)[0]]: 4, ['a:' + solo(B)[0]]: 5, ['a:' + solo(A)[1]]: 3 };
  assert.deepEqual(artistesAimes(r), [B, A]);
  assert.deepEqual(artistesAimes({ ['a:' + solo(A)[0]]: AIME - 0.5 }), []);
  assert.deepEqual(artistesAimes({ 'a:inconnu': 5 }), []);
  // à égalité, le dernier noté passe devant
  const egal = { ['a:' + solo(A)[0]]: 5, ['a:' + solo(B)[0]]: 5 };
  assert.deepEqual(artistesAimes(egal, { ['a:' + solo(A)[0]]: '2026-01-02', ['a:' + solo(B)[0]]: '2026-01-01' }), [
    A,
    B,
  ]);
  assert.deepEqual(artistesAimes(egal, { ['a:' + solo(A)[0]]: '2026-01-01', ['a:' + solo(B)[0]]: '2026-01-02' }), [
    B,
    A,
  ]);
});

test('propose ce que je n’ai ni noté ni écouté de l’artiste aimé, deux titres au plus', () => {
  const r = { ['a:' + solo(A)[0]]: 5 },
    entendu = { ['a:' + solo(A)[1]]: true };
  const l = recommander({ r, entendu }),
    deLui = l.filter(x => x.why === 'artiste');
  assert.equal(deLui.length, 2);
  assert.equal(l[0].why, 'artiste');
  assert.ok(deLui.every(x => nom(x.k) === A && !r[x.k] && !entendu[x.k]));
  assert.ok(l.every(x => !r[x.k] && !entendu[x.k]));
  assert.equal(l.length, MAX_RECO); // complété par les incontournables
});

test('mes amis : le titre le plus partagé d’abord, jamais un titre noté ou écouté', () => {
  const k1 = 'a:' + solo(A)[0],
    k2 = 'a:' + solo(B)[0];
  const avis = [
    { k: k1, v: 5, u: 'ana' },
    { k: k2, v: 4, u: 'ana' },
    { k: k2, v: 4.5, u: 'bob' },
    { k: k1, v: 2, u: 'bob' },
    { k: 'a:inconnu', v: 5, u: 'bob' },
  ];
  assert.deepEqual(
    aimesDesAmis(avis).map(x => [x.k, x.ami, x.v, x.autres]),
    [
      [k2, 'bob', 4.5, 1],
      [k1, 'ana', 5, 0],
    ]
  );
  const l = recommander({ r: {}, amis: avis });
  assert.deepEqual(
    l.slice(0, 2).map(x => x.k),
    [k2, k1]
  );
  assert.ok(!recommander({ r: { [k2]: 3 }, amis: avis }).some(x => x.k === k2));
  assert.ok(!recommander({ r: {}, entendu: { [k2]: true }, amis: avis }).some(x => x.k === k2));
});

test('jamais deux fois la même pochette, et un ordre qui ne change pas', () => {
  const r = { ['a:' + solo(A)[0]]: 5, ['a:' + solo(B)[0]]: 4 },
    avis = [{ k: 's:' + AL[solo(A)[1]].tr[0], v: 5, u: 'ana' }];
  const l = recommander({ r, amis: avis });
  assert.equal(new Set(l.map(x => disque(x.k))).size, l.length);
  assert.deepEqual(recommander({ r, amis: avis }), l);
});
