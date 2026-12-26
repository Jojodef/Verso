import assert from 'node:assert/strict';
import test from 'node:test';
import { S, artistIdsOf } from '../data/index.js';
import { fromPath } from '../lib/route.js';
import { allArtists, artistInfo } from './artists.js';
import { genreInfo, genreSlug } from './genres.js';

test('genres : casse, accents, tirets et espaces désignent la même page', () => {
  assert.equal(genreSlug('Pop-Rap'), genreSlug('pop rap'));
  assert.equal(genreSlug('hip-hop'), genreSlug('Hip Hop'));
  assert.equal(genreSlug('Rap'), 'hip-hop');
  assert.equal(genreSlug('boombap'), genreSlug('Boom bap'));
  assert.equal(genreSlug('hard'), genreSlug('Hardcore'));
  assert.notEqual(genreSlug('pop rap'), genreSlug('Pop rap & R&B'));
  assert.deepEqual(fromPath('/genre/Pop%20Rap'), { v: 'gn', gn: 'pop-rap' });
  assert.equal(fromPath('/genre/polka'), null);
});

test('genres : chaque genre affiché sur une page d’artiste a une page qui contient cet artiste', () => {
  for (const { id } of allArtists())
    for (const g of artistInfo(id).genres)
      assert.ok(
        genreInfo(genreSlug(g))?.artistes.some(a => a.id === id),
        `${id} : ${g}`
      );
});

test('genres : un son suit son disque et tous ses artistes, invités compris', () => {
  const drill = genreInfo('drill');
  const artistes = new Set(drill.artistes.map(a => a.id));
  const sons = new Set(drill.sons);
  for (const s of Object.keys(S)) if (artistIdsOf(s).some(a => artistes.has(a))) assert.ok(sons.has(s), s);
  assert.equal(genreInfo('polka'), null);
});
