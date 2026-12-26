import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL, S, genresOf, typeOf } from '../data/index.js';
import { albumsOf, sansSingles, soundsOf } from './selection.js';
import { NOFILTER, activeCount, albumsFiltered, family, panelCount, soundsRated, soundsToRate } from './filters.js';

const ids = albumsOf('all');
const rien = () => false;
const f = patch => ({ ...NOFILTER, ...patch });

test('filtres : sans filtre, les listes ne changent pas', () => {
  assert.equal(activeCount(NOFILTER), 0);
  assert.deepEqual(albumsFiltered(ids, NOFILTER, {}), sansSingles(ids));
  assert.deepEqual(soundsToRate(ids, [], NOFILTER, rien), soundsOf(ids, [], rien));
});

test('filtres : par type, la mixtape n’est plus rangée avec les albums', () => {
  for (const type of ['Album', 'Mixtape', 'EP']) {
    const l = albumsFiltered(ids, f({ type }), {});
    assert.ok(l.length > 0 && l.every(i => typeOf(i) === type), type);
    assert.ok(
      soundsToRate(ids, [], f({ type }), rien).every(s => typeOf(S[s].al) === type),
      type
    );
  }
});

test('filtres : par année, avec le type', () => {
  const al = ids.find(i => typeOf(i) === 'Album'),
    l = albumsFiltered(ids, f({ type: 'Album', year: String(AL[al].y) }), {});
  assert.ok(l.includes(al) && l.every(i => AL[i].y === AL[al].y && typeOf(i) === 'Album'));
});

test('filtres : une certification réunit ses paliers (2× platine est du platine)', () => {
  assert.deepEqual(['or', 'double-or', 'triple-platine', 'quadruple-diamant', undefined].map(family), [
    'or',
    'or',
    'platine',
    'diamant',
    '',
  ]);
  for (const cert of ['or', 'platine', 'diamant']) {
    const l = albumsFiltered(ids, f({ cert }), {});
    assert.ok(l.length > 0 && l.every(i => family(AL[i].certification) === cert), cert);
  }
});

test('filtres : pour les sons, la certification est celle du son, et tous les titres certifiés sont là', () => {
  const attendus = Object.keys(S).filter(s => family(S[s].certification) === 'or');
  const l = soundsToRate(ids, [], f({ cert: 'or' }), rien);
  assert.deepEqual([...l].sort(), attendus.sort());
  assert.ok(!soundsToRate(ids, [], f({ cert: 'or' }), s => s === l[0]).includes(l[0]));
});

test('filtres : ma note, sur les albums comme sur les sons', () => {
  const [a1, a2] = sansSingles(ids),
    [s1, s2] = AL[a1].tr;
  const r = { ['a:' + a1]: 4.5, ['a:' + a2]: 2, ['s:' + s1]: 5, ['s:' + s2]: 3 };
  assert.deepEqual(albumsFiltered(ids, f({ note: '4' }), r), [a1]);
  assert.deepEqual(albumsFiltered(ids, f({ note: '5' }), r), []);
  const pasNotes = albumsFiltered(ids, f({ note: 'none' }), r);
  assert.ok(!pasNotes.includes(a1) && !pasNotes.includes(a2) && pasNotes.length === sansSingles(ids).length - 2);
  // celui qu'on vient de noter reste un instant (useHideRated : `gone` est faux)
  assert.ok(albumsFiltered(ids, f({ note: 'none' }), r, al => al !== a1).includes(a1));
  assert.deepEqual(soundsRated(ids, r, f({ note: '4' })), [s1]);
  assert.deepEqual(soundsRated(ids, r, f({ note: '3' })).sort(), [s1, s2].sort());
  assert.deepEqual(soundsRated(ids, r, f({ note: 'none' })), []);
});

test('filtres : par sous-genre, avec les autres filtres ; un disque sans sous-genre connu n’en a aucun', () => {
  const ids = Object.keys(AL),
    trap = albumsFiltered(ids, { ...NOFILTER, genre: 'trap' }, {});
  assert.ok(trap.length > 20);
  assert.ok(trap.every(al => genresOf(al).includes('trap')));
  const annee = String(AL[trap[0]].y);
  assert.ok(
    albumsFiltered(ids, { ...NOFILTER, genre: 'trap', year: annee }, {}).every(al => String(AL[al].y) === annee)
  );
  const sons = soundsToRate(ids, [], { ...NOFILTER, genre: 'drill' }, () => false);
  assert.ok(sons.length && sons.every(s => genresOf(S[s].al).includes('drill')));
  // le sous-genre compte pour « Aucun album avec ces filtres », pas sur le bouton « Filtres »
  assert.equal(activeCount({ ...NOFILTER, genre: 'trap' }), 1);
  assert.equal(panelCount({ ...NOFILTER, genre: 'trap' }), 0);
});
