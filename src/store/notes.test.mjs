/* Profil → Notes & avis : la date d'une note, le tri, les filtres et les pages. npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { AL, S, artistNamesOf } from '../data/index.js';
import {
  NOTRI,
  VUES,
  dansPalier,
  dateAvis,
  dateNote,
  grouper,
  jourCourt,
  moyenne,
  paginer,
  parArtiste,
  trier,
} from './notes.js';
import { fromPath, toPath } from '../lib/route.js';
import { initialState, reducer } from './reducer.js';

globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

const [x, y, z] = Object.keys(AL).map(id => 'a:' + id),
  etat = plus => ({ r: {}, sr: {}, rd: {}, ...plus });

test('la date d’une note est celle de l’écoute, sinon celle de la note', () => {
  const st = etat({
    rd: { [x]: '2026-03-10T12:00:00Z', [y]: '2026-03-10T12:00:00Z' },
    sr: { [x]: { date: '2025-01-02' } },
  });
  assert.deepEqual([dateNote(st, x).mot, dateNote(st, x).iso], ['Écouté', '2025-01-02']);
  assert.deepEqual([dateNote(st, y).mot, dateNote(st, y).iso], ['Noté', '2026-03-10']);
  assert.equal(dateNote(st, z), null);
  assert.equal(dateAvis(etat({ sr: { [x]: { text: 'ok', at: '2026-05-06T12:00:00Z' } } }), x).iso, '2026-05-06');
});

test('le jour est écrit avec l’année seulement quand ce n’est pas celle en cours', () => {
  const now = new Date(2026, 5, 1);
  assert.equal(jourCourt('2026-03-05', now), '5 mars');
  assert.equal(jourCourt('2025-03-05', now), '5 mars 2025');
  assert.equal(jourCourt('', now), '');
  assert.equal(jourCourt('n’importe quoi', now), '');
});

test('tris : récents, anciens, meilleure et moins bonne note ; sans note en dernier', () => {
  const st = etat({
    r: { [x]: 3, [y]: 5 },
    rd: { [x]: '2026-01-01T12:00:00Z', [y]: '2026-02-01T12:00:00Z', [z]: '2026-03-01T12:00:00Z' },
  });
  const ordre = tri => trier(st, [x, y, z], { ...NOTRI, tri });
  assert.deepEqual(ordre('recent'), [z, y, x]);
  assert.deepEqual(ordre('ancien'), [x, y, z]);
  assert.deepEqual(ordre('haut'), [y, x, z]);
  assert.deepEqual(ordre('bas'), [x, y, z]);
});

test('paliers de note et artiste', () => {
  assert.ok(dansPalier(4.5, '4') && !dansPalier(5, '4') && dansPalier(5, '5'));
  assert.ok(dansPalier(2.5, '0') && !dansPalier(3, '0') && !dansPalier(0, '0'));
  assert.ok(dansPalier(0, ''), 'sans note : seulement « Toutes »');
  const nom = artistNamesOf(x.slice(2))[0];
  assert.ok(parArtiste(x, nom.toUpperCase()) && parArtiste(x, '  ') && !parArtiste(x, 'zzzz'));
  const st = etat({ r: { [x]: 5, [y]: 2 } });
  assert.deepEqual(trier(st, [x, y], { ...NOTRI, note: '5' }), [x]);
  assert.deepEqual(trier(st, [x, y], { ...NOTRI, art: 'zzzz' }), []);
});

test('pages de 20, ramenées dans les bornes', () => {
  const l = Array.from({ length: 45 }, (_, i) => i);
  assert.deepEqual([paginer(l, 1).lignes.length, paginer(l, 1).pages], [20, 3]);
  assert.deepEqual([paginer(l, 3).debut, paginer(l, 3).fin, paginer(l, 3).lignes[0]], [40, 45, 40]);
  assert.equal(paginer(l, 9).page, 3);
  assert.equal(paginer(l, 0).page, 1);
  assert.deepEqual([paginer([], 4).page, paginer([], 4).pages], [1, 1]);
});

test('une note garde sa date tant qu’il reste quelque chose sur le titre', () => {
  const son = 's:' + AL[x.slice(2)].tr[0],
    id = son.slice(2);
  let st = reducer(initialState(), { type: 'rsave', s: id, v: 4, date: '', text: '', fav: false });
  const d = st.rd[son];
  assert.ok(d);
  st = reducer(st, { type: 'rsave', s: id, v: 2, date: '', text: 'Bien', fav: false });
  assert.equal(st.rd[son], d, 'changer la note ne change pas sa date, comme created_at dans la base');
  const at = st.sr[son].at;
  assert.ok(at);
  st = reducer(st, { type: 'rsave', s: id, v: 3, date: '2026-01-02', text: 'Bien', fav: false });
  assert.equal(st.sr[son].at, at, 'même texte : même publication');
  st = reducer(st, { type: 'rdel', s: id });
  assert.equal(son in st.rd, false);
});

test('groupes par album (un son va avec le sien) et par artiste, dans l’ordre de la liste', () => {
  const [a1, a2] = Object.keys(AL),
    sons = al => Object.keys(S).filter(id => S[id].al === al),
    [s1, s2] = sons(a1),
    liste = ['s:' + s1, 'a:' + a2, 'a:' + a1, 's:' + s2];
  const g = grouper(liste, 'album');
  assert.deepEqual(
    g.map(x => [x.cle, x.al, x.keys]),
    [
      [a1, a1, ['s:' + s1, 'a:' + a1, 's:' + s2]],
      [a2, a2, ['a:' + a2]],
    ]
  );
  const par = grouper(liste, 'artiste');
  assert.equal(par[0].cle, artistNamesOf(s1)[0]);
  assert.equal(par.flatMap(x => x.keys).length, liste.length, 'aucun titre perdu ni doublé');
});

test('moyenne des seuls titres notés', () => {
  const st = etat({ r: { [x]: 4, [y]: 4.5 } });
  assert.equal(moyenne(st, [x, y, z]), 4.3);
  assert.equal(moyenne(st, [z]), 0);
});

test('« Voir tout » a son adresse et ses vues', () => {
  for (const vn of ['r', 'v']) assert.deepEqual(fromPath(toPath({ v: 'notes', vn })), { v: 'notes', vn });
  assert.equal(toPath({ v: 'notes', vn: 'r' }), '/profil/notes');
  const st = reducer(initialState(), { type: 'go', v: 'notes', vn: 'v' });
  assert.deepEqual([st.v, st.vn, st.nt.mode], ['notes', 'v', 'liste']);
  assert.ok(VUES.some(v => v[0] === NOTRI.mode));
});
