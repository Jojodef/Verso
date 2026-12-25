/* Le studio et le compte : rien de partagé sans accord, rien qui passe d'un compte à l'autre. npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState, reducer } from './reducer.js';
import { STUDIO_KEY, saveStudio } from './studio.js';

const box = new Map();
globalThis.localStorage = {
  getItem: k => box.get(k) ?? null,
  setItem: (k, v) => box.set(k, String(v)),
  removeItem: k => box.delete(k),
};
const disque = 'a:ra475a63d',
  slots = [disque, ...Array(9).fill(null)];
const session = id => ({
  type: 'session',
  user: id && { id },
  username: id,
  xp: 0,
  ...Object.fromEntries(['r', 'sr', 'f', 'q', 'l', 'my', 'ev', 'pv', 'rep', 'el', 'xe'].map(k => [k, {}])),
  ned: [],
  an: [],
  pl: [],
});
const run = (...as) => as.reduce(reducer, initialState);

test('le partage n’est jamais supposé', () => {
  const st = run(session('u1'));
  assert.equal(st.so.share, null);
  assert.equal(reducer(st, { type: 'studioOnline', uid: 'u1', studio: null }).so.share, false);
  assert.equal(
    reducer(st, { type: 'studioOnline', uid: 'u1', studio: { theme: 'warm', slots: null } }).so.share,
    false
  );
  const oui = reducer(st, { type: 'studioOnline', uid: 'u1', studio: { theme: 'warm', slots } });
  assert.deepEqual([oui.so.share, oui.studio.slots[0]], [true, disque]);
});

test('« Modifier » ouvert : le choix est lu, le brouillon reste', () => {
  const st = run(session('u1'), { type: 'roomo' });
  const n = reducer(st, { type: 'studioOnline', uid: 'u1', studio: { theme: 'warm', slots } });
  assert.equal(n.so.share, true);
  assert.equal(n.studio, st.studio);
  assert.ok(n.studioEdit);
});

test('appareil partagé : le studio d’un compte ne passe pas au suivant', () => {
  box.clear();
  saveStudio({ theme: 'warm', slots }, 'u1');
  const a = run(session('u1'));
  assert.equal(a.studio.slots[0], disque);
  const parti = reducer(a, session(null));
  assert.equal(parti.studio.slots, null);
  assert.equal(reducer(parti, session('u2')).studio.slots, null);
  assert.equal(reducer(parti, session('u1')).studio.slots[0], disque);
  assert.equal(box.has(STUDIO_KEY), false);
});

test('le même compte relu garde ses amis', () => {
  const st = run(session('u1'), { type: 'so', uid: 'u1', patch: { rel: [] } });
  assert.deepEqual(reducer(st, session('u1')).so.rel, []);
  assert.equal(reducer(st, session('u2')).so.rel, null);
});

test('un « Enregistrer » resté sur l’appareil n’est pas remplacé, et repart', () => {
  const st = run(session('u1')),
    n = reducer(st, { type: 'studioOnline', uid: 'u1', keep: true, studio: { theme: 'warm', slots } });
  assert.equal(n.studio, st.studio);
  assert.equal(n.studioSaved, st.studioSaved + 1);
});
