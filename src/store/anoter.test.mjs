import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL } from '../data/index.js';
import { initialState, reducer } from './reducer.js';

const al = Object.keys(AL)[0],
  a = 'a:' + al,
  s = AL[al].tr[0],
  k = 's:' + s;
const fais = (st, ...actions) => actions.reduce(reducer, st);

test('à noter : une bascule, sans toucher « Ma liste »', () => {
  let st = fais(initialState(), { type: 'tg', m: 'n', key: a });
  assert.equal(st.n[a], true);
  assert.equal(st.q[a], undefined);
  st = fais(st, { type: 'tg', m: 'n', key: a });
  assert.ok(!st.n[a]);
});

test('à noter : une note retire le titre, par les vinyles comme par la fenêtre d’avis', () => {
  const st = fais(initialState(), { type: 'tg', m: 'n', key: a }, { type: 'tg', m: 'n', key: k });
  assert.ok(!fais(st, { type: 'rate', key: a, v: 4 }).n[a]);
  assert.ok(!fais(st, { type: 'rsave', s, v: 3.5 }).n[k]);
  // un avis sans note ne le retire pas
  assert.ok(fais(st, { type: 'rsave', s, v: 0, text: 'à réécouter' }).n[k]);
});

test('à noter : au chargement du compte, ce qui est déjà noté n’y est plus', () => {
  const st = fais(initialState(), {
    type: 'session',
    user: { id: 'u' },
    username: 'moi',
    xp: 0,
    r: { [a]: 4 },
    sr: {},
    f: {},
    q: {},
    n: { [a]: true, [k]: true },
    l: {},
    my: {},
    ev: {},
    pv: {},
    rep: {},
    el: {},
    ned: [],
    xe: {},
    an: [],
    pl: [],
  });
  assert.deepEqual(st.n, { [k]: true });
});
