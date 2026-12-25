import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../data/index.js';
import { EDIT_KEY, cleanEdit, loadLocalEdits, saveLocalEdits } from './edits.js';
import { initialState, reducer } from './reducer.js';
import { EDA, edFilt, edLk } from './selectors.js';

const SONG = Object.keys(S)[0];
const url = n => `https://www.tiktok.com/@moi/video/75218596811874009${n}`;
const row = (id, over) => ({
  id,
  s: SONG,
  url: url(10 + Number(id.slice(1))),
  d: `2026-01-0${id.slice(1)}T10:00:00Z`,
  ...over,
});
const post = (st, id, over) => reducer(st, { type: 'postEdit', id, f: { s: SONG }, url: url(99), h: '', ...over });
const ids = st => EDA(st).map(e => e.id);

test('un edit relu est revérifié : adresse, son, titre, tags, ambiance, compteur', () => {
  const e = cleanEdit(row('e1', { title: 'x'.repeat(90), t: ['cl', 'pirate'], am: 'pirate', l: -3, al: 'faux' }));
  assert.equal(e.title.length, 48);
  assert.deepEqual([e.t, e.am, e.l, e.al, e.vid], [['cl'], 'neon', 0, S[SONG].al, '7521859681187400911']);
  assert.equal(cleanEdit(row('e1')).h, 'Edit sur ' + S[SONG].t);
  for (const bad of [null, row('e1', { url: 'javascript:alert(1)' }), row('e1', { url: 'https://exemple.fr/v' })])
    assert.equal(cleanEdit(bad), null);
  assert.equal(cleanEdit(row('e1', { s: '__proto__' })), null);
});

test('sans compte : les edits et leurs « j’aime » survivent au rechargement, le reste du stockage est ignoré', () => {
  const box = new Map();
  globalThis.localStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
  try {
    saveLocalEdits([cleanEdit(row('e1'))], { e1: true, autre: true });
    const back = loadLocalEdits();
    assert.deepEqual([back.ned.map(e => e.id), back.el], [['e1'], { e1: true }]);
    assert.equal(initialState().ned.length, 1);
    // un stockage trafiqué ne fait pas passer l'edit pour celui d'un autre
    box.set(EDIT_KEY, JSON.stringify({ v: 1, ned: [row('e1', { u: 'alice', uid: 'a', l: 999 }), { id: 2 }] }));
    const [e] = loadLocalEdits().ned;
    assert.deepEqual([e.u, e.uid, e.l, loadLocalEdits().ned.length], ['*', null, 0, 1]);
    box.set(EDIT_KEY, 'pas du JSON');
    assert.deepEqual(loadLocalEdits(), { ned: [], el: {} });
  } finally {
    delete globalThis.localStorage;
  }
});

test('publier : affiché tout de suite, XP une fois par son, jamais deux fois le même lien', () => {
  const st = post(initialState(), 'n1');
  assert.deepEqual([ids(st), st.v, st.ec.length], [['n1'], 'ed', 0]);
  assert.equal(st.xp, 15);
  const again = post(st, 'n2');
  assert.deepEqual([ids(again), again.toast.m], [['n1'], 'Tu as déjà posté ce lien']);
  assert.equal(post(st, 'n3', { url: url(98) }).xp, 15);
  assert.equal(post(initialState(), 'n4', { url: 'https://vm.tiktok.com/..' }).ned.length, 0);
});

test('liste : les miens et ceux des autres, sans doublon, les plus récents d’abord', () => {
  const me = { ...initialState(), user: { id: 'moi' }, ned: [cleanEdit(row('e2', { uid: 'moi', l: 0 }))] };
  const list = [
    row('e1', { uid: 'x', u: 'alice', l: 2 }),
    row('e2', { uid: 'moi', u: 'bob', l: 5 }),
    row('e3', { uid: 'moi', u: 'bob' }),
  ].map(cleanEdit);
  const st = reducer(me, { type: 'edits', list });
  assert.deepEqual(ids(st), ['e3', 'e2', 'e1']);
  assert.deepEqual(
    EDA(st).map(e => e.u),
    ['*', '*', 'alice']
  ); // e3 : le mien, posté d'un autre appareil
  assert.equal(EDA(st)[1].l, 5); // compteur le plus frais
  assert.equal(reducer(st, { type: 'edits', list: null }).ec.length, 3); // lecture ratée : on garde
  assert.deepEqual(
    edFilt(st, 'tr').map(e => e.id),
    ['e2', 'e1']
  );
});

test('supprimer : le sien seulement, et il ne revient pas avec la lecture suivante', () => {
  const list = [row('e1', { uid: 'x', u: 'alice' }), row('e3', { uid: 'moi', u: 'bob' })].map(cleanEdit);
  const st = reducer({ ...initialState(), user: { id: 'moi' } }, { type: 'edits', list });
  assert.equal(reducer(st, { type: 'edd', id: 'e1' }), st);
  const gone = reducer(st, { type: 'edd', id: 'e3' });
  assert.deepEqual([ids(gone), gone.gone], [['e1'], { e3: true }]);
  assert.deepEqual(ids(reducer(gone, { type: 'edits', list })), ['e1']);
});

test('aimer : un compte pour l’edit d’un autre ; son edit gardé sur l’appareil, librement', () => {
  const shared = reducer(initialState(), {
    type: 'edits',
    list: [cleanEdit(row('e1', { uid: 'x', u: 'alice', l: 2 }))],
  });
  const no = reducer(shared, { type: 'edl', id: 'e1', h: 't' });
  assert.deepEqual([no.el, no.toast.m], [{}, 'Il faut un compte pour aimer un edit']);
  const yes = reducer({ ...shared, user: { id: 'moi' } }, { type: 'edl', id: 'e1', h: 't' });
  assert.equal(edLk(yes, EDA(yes)[0]), 3);
  const local = post(initialState(), 'n1');
  assert.deepEqual(reducer(local, { type: 'edl', id: 'n1', h: 't' }).el, { n1: true });
});

test('connexion et déconnexion : mes edits sont ceux du compte, puis ceux de l’appareil', () => {
  const inside = reducer(post(initialState(), 'n1'), {
    type: 'session',
    user: { id: 'moi' },
    username: 'bob',
    xp: 0,
    ned: [cleanEdit(row('e2', { uid: 'moi', u: 'bob' }))],
    el: { e2: true },
    r: {},
    f: {},
    q: {},
    l: {},
    sr: {},
    my: {},
    ev: {},
    pv: {},
    rep: {},
    xe: {},
    an: [],
    pl: [],
  });
  assert.deepEqual([inside.ned.map(e => e.id), inside.el, inside.gone], [['e2'], { e2: true }, {}]);
  // relu du compte avec mon pseudo, il reste reconnu comme le mien (profil, bouton « Supprimer »)
  assert.equal(EDA(inside)[0].u, '*');
  assert.deepEqual(reducer(inside, { type: 'session', user: null }).ned, []);
});

test('publier : le message dit si l’edit est sur le compte ou sur l’appareil ; l’état du compte s’efface à la connexion', () => {
  const visiteur = post(initialState(), 'e1');
  assert.match(visiteur.toast.m, /^Edit gardé sur cet appareil/);
  let st = reducer(initialState(), { type: 'account', cpt: 'lecture' });
  assert.equal(st.cpt, 'lecture');
  const vide = {
    r: {},
    sr: {},
    f: {},
    q: {},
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
  };
  st = reducer(st, { type: 'session', user: { id: 'u1', email: '' }, username: 'moi', xp: 0, ...vide });
  assert.equal(st.cpt, null);
  st = post(st, 'e2');
  assert.match(st.toast.m, /^Edit publié/);
  assert.deepEqual([st.ned[0].id, st.ned[0].uid], ['e2', 'u1']);
});

test('relire la même liste d’edits ne change rien (pas de page reconstruite à chaque retour sur l’accueil)', () => {
  const e = post(initialState(), 'e1').ned[0],
    lu = reducer(initialState(), { type: 'edits', list: [e] });
  assert.equal(lu.ec.length, 1);
  assert.equal(reducer(lu, { type: 'edits', list: [{ ...e }] }), lu);
  assert.equal(reducer(lu, { type: 'edits', list: null }), lu);
  assert.equal(reducer(lu, { type: 'edits', list: [{ ...e, l: 2 }] }).ec[0].l, 2);
});

test('TikTok n’est chargé qu’après un clic annoncé : sa carte, ou le bouton du lecteur', () => {
  let st = post(initialState(), 'tk');
  st = post(st, 'reel', { url: 'https://www.instagram.com/reel/abc123/' });
  const list = ['reel', 'tk'];
  assert.equal(st.edtt, false);
  assert.equal(reducer(st, { type: 'edo', id: 'tk', list }).edtt, true);
  // ouvert sur un Reel puis « suivant » : on arrive sur le TikTok sans l'avoir demandé
  const suivant = reducer(reducer(st, { type: 'edo', id: 'reel', list }), { type: 'edv', d: 1 });
  assert.deepEqual([suivant.ed, suivant.edtt], ['tk', false]);
  assert.equal(reducer(suivant, { type: 'edtt' }).edtt, true);
});

test('lecteur : « précédent / suivant » redemande avant de charger TikTok', () => {
  const list = [row('e1'), row('e2')].map(cleanEdit);
  const base = reducer(initialState(), { type: 'edits', list });
  // toucher la carte vaut pour cet edit
  let st = reducer(base, { type: 'edo', id: 'e1', list: ['e1', 'e2'] });
  assert.equal(st.edtt, true);
  for (const [d, id] of [
    [1, 'e2'],
    [-1, 'e1'],
  ]) {
    st = reducer(st, { type: 'edv', d });
    assert.deepEqual([st.ed, st.edtt], [id, false]);
    st = reducer(st, { type: 'edtt' }); // « Charger la vidéo »
    assert.equal(st.edtt, true);
  }
  // un seul edit : « suivant » reste sur la même vidéo, qui n'est pas coupée
  const seul = reducer(reducer(base, { type: 'edo', id: 'e1', list: ['e1'] }), { type: 'edv', d: 1 });
  assert.deepEqual([seul.ed, seul.edtt], ['e1', true]);
});
