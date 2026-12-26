import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL, S } from '../data/index.js';
import { fromPath, toPath } from '../lib/route.js';
import { initialState, reducer } from './reducer.js';
import {
  SHELVES_OF,
  SLOTS,
  albumOf,
  bestOf,
  cleanStudio,
  place,
  platterTrack,
  roomOf,
  slotsOf,
  swap,
  trackFor,
  tvOf,
} from './studio.js';

const [a1, a2, a3, a4] = Object.keys(AL).filter(i => AL[i].tr.length > 3);
const vide = () => ({ ...initialState(), studio: { theme: 'charbon', slots: null } });

test('studio : ce qui est relu du navigateur est revérifié', () => {
  assert.deepEqual(cleanStudio(null), { theme: 'charbon', slots: null });
  assert.equal(cleanStudio({ theme: '<img>', slots: null }).theme, 'charbon');
  const x = cleanStudio({ theme: 'neon', slots: ['a:' + a1, 'a:parti', 42, 's:' + AL[a1].tr[0], 'a:' + a2] });
  assert.equal(x.theme, 'neon');
  assert.equal(x.slots.length, SLOTS);
  // l'inconnu est écarté, et un second titre du même album ne remet pas la même pochette
  assert.deepEqual(x.slots.slice(0, 5), ['a:' + a1, null, null, null, 'a:' + a2]);
});

test('studio : sans choix, la vitrine montre dix disques différents de la sélection de départ', () => {
  const r = roomOf(vide(), 'a');
  assert.equal(r.source, 'classics');
  assert.equal(r.slots.length, SLOTS);
  assert.equal(new Set(r.slots.map(albumOf)).size, SLOTS);
});

test('studio : favoris et écoutés, le plus récent sur la platine', () => {
  const st = { ...vide(), f: { ['a:' + a1]: true, ['a:' + a2]: true }, l: { ['a:' + a3]: true } };
  assert.deepEqual(roomOf(st, 'f').slots.slice(0, 3), ['a:' + a2, 'a:' + a1, null]);
  assert.equal(roomOf(st, 'l').slots[0], 'a:' + a3);
});

test('studio : « Ma liste » remplit les étagères et laisse la platine libre', () => {
  const st = { ...vide(), q: { ['a:' + a1]: true, ['a:' + a2]: true } };
  const { slots } = roomOf(st, 'q');
  assert.equal(slots[0], null);
  assert.deepEqual(slots.slice(1, 4), ['a:' + a2, 'a:' + a1, null]);
  assert.equal(slots.length, 10);
});

test('studio : le récap range mes mieux notés, albums d’abord', () => {
  const son = 's:' + AL[a4].tr[0];
  const st = { ...vide(), r: { [son]: 5, ['a:' + a1]: 3, ['a:' + a2]: 4.5, ['a:' + a3]: 0 } };
  assert.deepEqual(roomOf(st, 'w').slots.slice(0, 4), ['a:' + a2, 'a:' + a1, son, null]);
  // à note égale, la plus récente devant ; la liste garde aussi un son dont l'album est noté
  const egal = { ...vide(), r: { ['a:' + a1]: 5, ['a:' + a2]: 5, ['s:' + AL[a1].tr[0]]: 4 } };
  assert.deepEqual(bestOf(egal), ['a:' + a2, 'a:' + a1, 's:' + AL[a1].tr[0]]);
});

test('studio : un autre onglet garde la vitrine choisie', () => {
  const slots = cleanStudio({ slots: ['a:' + a1] }).slots;
  const st = { ...vide(), studio: { theme: 'charbon', slots } };
  assert.deepEqual(roomOf(st, 'x'), { source: 'mine', slots });
});

test('studio : poser un disque échange sa place avec celui de la platine', () => {
  assert.deepEqual(swap(['p', 'e1', null, 'e3'], 3), ['e3', 'e1', null, 'p']);
  assert.deepEqual(swap([null, 'e1'], 1), ['e1', null]);
});

test('studio : le titre écouté suit mes goûts, sinon le disque', () => {
  const tr = AL[a1].tr;
  assert.equal(trackFor(vide(), 's:' + tr[2]), tr[2]);
  assert.ok(tr.includes(trackFor(vide(), 'a:' + a1)));
  assert.equal(trackFor({ ...vide(), f: { ['s:' + tr[3]]: true } }, 'a:' + a1), tr[3]);
  assert.equal(trackFor(vide(), null), null);
});

test('studio : la télé n’ouvre que ce qui existe', () => {
  assert.equal(tvOf(vide(), null).kind, 'off');
  assert.equal(tvOf(vide(), 'a:' + a1).kind, 'none');
  const s = AL[a1].tr[1];
  const edit = { id: 'e1', s, al: S[s].al, p: 'TikTok', t: [], l: 0, u: '*', uid: null };
  const tv = tvOf({ ...vide(), ned: [edit] }, 'a:' + a1);
  assert.deepEqual([tv.kind, tv.edit.id, tv.list], ['edit', 'e1', ['e1']]);
});

test('disquaire : un disque posé à la main vient sur la platine, et un seul échange à la fois', () => {
  const slots = cleanStudio({ slots: ['a:' + a1, 'a:' + a2, 'a:' + a3, 'a:' + a4] }).slots;
  let st = { ...vide(), studio: { theme: 'charbon', slots } };
  assert.equal(slotsOf(st).slots, slots); // rien de posé : la vitrine telle quelle
  st = reducer(st, { type: 'deck', key: 'a:' + a3 });
  assert.deepEqual(slotsOf(st).slots.slice(0, 4), ['a:' + a3, 'a:' + a2, 'a:' + a1, 'a:' + a4]);
  st = reducer(st, { type: 'deck', key: 'a:' + a4 }); // le précédent retourne à sa place
  assert.deepEqual(slotsOf(st).slots.slice(0, 4), ['a:' + a4, 'a:' + a2, 'a:' + a3, 'a:' + a1]);
  assert.equal(reducer(st, { type: 'deck', key: 'a:parti' }), st);
  // un disque que la pièce ne montre pas n'y change rien
  assert.deepEqual(slotsOf({ ...st, dq: 'f' }), roomOf(st, 'f'));
});

test('disquaire : l’inspecteur sait d’où il vient, et enregistrer ramène à la vitrine', () => {
  const ouvert = reducer(vide(), { type: 'vio', al: a1, deck: 'a:' + a1 });
  assert.equal(ouvert.vi.deck, 'a:' + a1);
  assert.equal(reducer(vide(), { type: 'vio', al: a1 }).vi.deck, null); // fiche album
  assert.equal(reducer(vide(), { type: 'vio', al: a1, deck: 'x' }).vi.deck, null);
  const st = reducer({ ...vide(), dq: 'q', deck: 'a:' + a2 }, { type: 'roomSave', studio: { theme: 'warm' } });
  assert.deepEqual([st.dq, st.deck, st.studio.theme], ['a', null, 'warm']);
  assert.ok(SHELVES_OF.some(([k]) => k === vide().dq));
});

test('disquaire : son adresse', () => {
  assert.equal(toPath({ v: 'dq' }), '/disquaire');
  assert.deepEqual(fromPath('/disquaire/'), { v: 'dq' });
});

test('disquaire : des notes qui arrivent pendant l’écoute ne changent pas le titre de la platine', () => {
  const tr = AL[a1].tr,
    avant = trackFor(vide(), 'a:' + a1),
    autre = tr.find(t => t !== avant),
    st = { ...vide(), f: { ['s:' + autre]: true } };
  assert.equal(trackFor(st, 'a:' + a1), autre);
  assert.equal(platterTrack(st, 'a:' + a1, avant), avant); // il joue : on le garde
  assert.equal(platterTrack(st, 'a:' + a1, null), autre);
  assert.equal(platterTrack(st, 'a:' + a1, AL[a2].tr[0]), autre); // un titre d'un autre disque ne compte pas
  assert.equal(platterTrack(st, 's:' + tr[2], avant), tr[2]);
  assert.equal(platterTrack(st, null, avant), null);
});

test('studio : « Modifier » montre le brouillon en direct, et « Annuler » rend la pièce', () => {
  let s = { ...initialState(), studio: { theme: 'charbon', slots: ['a:' + a1, ...Array(9).fill(null)] }, dq: 'f' };
  s = reducer(s, { type: 'roomo', at: 3 });
  assert.equal(s.studioEdit.at, 3);
  s = reducer(s, { type: 'roomd', patch: { theme: 'neon', slots: ['a:' + a2, ...Array(9).fill(null)] } });
  assert.deepEqual(slotsOf(s).slots[0], 'a:' + a2);
  assert.equal(s.studio.theme, 'charbon'); // rien n'est gardé
  const off = reducer(s, { type: 'roomx' });
  assert.equal(off.studioEdit, null);
  assert.equal(off.studio.slots[0], 'a:' + a1);
  const saved = reducer(s, { type: 'roomSave', studio: s.studioEdit });
  assert.deepEqual([saved.studio.theme, saved.studio.slots[0], saved.dq], ['neon', 'a:' + a2, 'a']);
  assert.equal(reducer(saved, { type: 'roomd', patch: { theme: 'beton' } }).studio.theme, 'neon'); // fenêtre fermée
});

test('studio : poser un disque remplit la première place libre, ou remplace celle qu’on a choisie', () => {
  const slots = ['a:' + a1, null, 'a:' + a2, ...Array(7).fill(null)];
  assert.deepEqual(place(slots, a3, null), { slots: slots.with(1, 'a:' + a3), at: null });
  assert.equal(place(slots, a3, 1).at, 3); // la place était libre : on passe à la suivante
  assert.equal(place(slots, a3, 2).at, 2); // remplacée : on peut en essayer un autre
  assert.equal(place(slots, a1, 5), null); // déjà exposé
  const full = Array.from({ length: SLOTS }, (_, i) => 'a:' + Object.keys(AL)[i + 20]);
  assert.equal(place(full, a1, null), null);
});
