import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL, S } from '../data/index.js';
import { NOFILTER, soundsToRate } from './filters.js';
import { albumsOf, frontOf, ratedOf, sansPochettesVues, sansSingles, songsOf, soundsOf } from './selection.js';

const ids = albumsOf('all');
const rated =
  (...songs) =>
  id =>
    songs.includes(id);

test('sons à noter : un son noté sort, le suivant prend sa place', () => {
  const before = soundsOf(ids, []);
  const after = soundsOf(ids, [], rated(before[0]));
  assert.ok(!after.includes(before[0]));
  assert.deepEqual(after.slice(0, 24), before.slice(1, 25));
});

test('sons à noter : les premiers ne viennent pas des albums visibles en tête de « à la une »', () => {
  for (const f of ['all', 'cl', 'new']) {
    const list = albumsOf(f),
      front = frontOf(list);
    const first = soundsOf(list, []).slice(0, front.size);
    assert.ok(front.size > 0 && first.every(s => !front.has(S[s].al)), f);
  }
  // un son à punchlines d'un album de tête ne repasse pas devant
  const known = AL[[...frontOf(ids)][0]].tr[0];
  assert.notEqual(soundsOf(ids, [known])[0], known);
});

test('sons à noter : un album dont le titre proposé est noté revient en bout de liste avec un autre', () => {
  const album = ids.find(i => AL[i].tr.length > 3);
  const [first] = soundsOf([album], []);
  const next = soundsOf([album], [], rated(first));
  assert.equal(next.length, 1);
  assert.notEqual(next[0], first);
  assert.equal(S[next[0]].al, album);
  // tout l'album noté : plus rien à proposer
  assert.deepEqual(soundsOf([album], [], rated(...AL[album].tr)), []);
});

test('notés : tous les sons notés du raccourci, pas seulement ceux proposés', () => {
  const album = ids.find(i => AL[i].tr.length > 3);
  const r = {
    ['s:' + AL[album].tr[3]]: 4,
    ['s:' + AL[album].tr[1]]: 2.5,
    ['s:' + AL[album].tr[2]]: 0,
    ['a:' + album]: 5,
  };
  assert.deepEqual(ratedOf(ids, r), [AL[album].tr[1], AL[album].tr[3]]);
  assert.deepEqual(ratedOf([], r), []);
});

test('vue « Tout » : aucun son des albums du carrousel, et une pochette une seule fois', () => {
  const shown = sansSingles(ids).slice(0, 24),
    [a, b] = sansSingles(ids)
      .slice(30)
      .filter(i => AL[i].tr.length > 2),
    songs = [AL[shown[0]].tr[0], AL[a].tr[0], AL[a].tr[1], AL[b].tr[2], AL[shown[23]].tr[1]];
  assert.deepEqual(sansPochettesVues(songs, shown), [AL[a].tr[0], AL[b].tr[2]]);
  const reste = sansPochettesVues(soundsOf(ids, []), shown);
  assert.ok(reste.length >= 24 && reste.every(s => !shown.includes(S[s].al)));
  assert.equal(new Set(reste.map(s => S[s].al)).size, reste.length);
});

test('classiques : la liste choisie, époques alternées, sons pris sur ses disques', () => {
  const albums = albumsOf('cl'),
    sons = songsOf('cl'),
    epoque = al => (AL[al].y < 2000 ? 0 : AL[al].y < 2010 ? 1 : 2);
  assert.ok(albums.every(al => AL[al]) && sons.every(s => S[s] && albums.includes(S[s].al)));
  assert.equal(new Set(albums).size, albums.length);
  assert.equal(new Set(sons).size, sons.length);
  assert.deepEqual(albums.slice(0, 6).map(epoque), [0, 1, 2, 0, 1, 2]);
  assert.deepEqual(
    sons.slice(0, 6).map(s => epoque(S[s].al)),
    [0, 1, 2, 0, 1, 2]
  );
  // plus de remix ni d'intro pris au hasard
  assert.ok(sons.every(s => !/remix|mix\b|intro|outro|interlude/i.test(S[s].t)));
  assert.equal(songsOf('all'), null);
  assert.equal(songsOf('new'), null);
});

test('classiques : la liste des sons suit les filtres et laisse de côté les sons notés', () => {
  const albums = albumsOf('cl'),
    sons = songsOf('cl'),
    jamais = () => false;
  assert.deepEqual(soundsToRate(albums, [], NOFILTER, jamais, sons), sons);
  assert.deepEqual(
    soundsToRate(albums, [], NOFILTER, s => s === sons[0], sons),
    sons.slice(1)
  );
  const an = soundsToRate(albums, [], { ...NOFILTER, year: '1997' }, jamais, sons);
  assert.ok(an.length > 1 && an.every(s => AL[S[s].al].y === 1997));
});

test('classiques, vue « Tout » : huit sons sans les huit albums du carrousel', () => {
  const shown = albumsOf('cl').slice(0, 8),
    sons = sansPochettesVues(songsOf('cl'), shown);
  assert.ok(sons.length >= 8 && sons.every(s => !shown.includes(S[s].al)));
});
