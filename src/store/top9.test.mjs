import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL } from '../data/index.js';
import { initialState } from './reducer.js';
import { choix9 } from './top9.js';

const al = Object.keys(AL)
  .slice(0, 12)
  .map(i => 'a:' + i);

test('rien à montrer sur un profil vide', () => {
  assert.deepEqual(choix9({ ...initialState(), studio: { theme: 'charbon', slots: null } }), []);
});

test('vitrine : les neuf étagères, la platine bouche un trou ; top : les mieux notés, neuf au plus', () => {
  const slots = [al[0], al[1], null, al[2], null, null, null, null, null, null];
  const st = {
    ...initialState(),
    studio: { theme: 'charbon', slots },
    r: Object.fromEntries(al.map((k, i) => [k, i === 11 ? 5 : 3])),
    f: { [al[3]]: 1, 'a:inconnu': 1 },
  };
  const c = Object.fromEntries(choix9(st).map(([k, , l]) => [k, l]));
  assert.deepEqual(c.vitrine, [al[1], al[2], al[0]]);
  assert.equal(c.top.length, 9);
  assert.equal(c.top[0], al[11]);
  assert.deepEqual(c.favoris, [al[3]]);
});
