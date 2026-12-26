import test from 'node:test';
import assert from 'node:assert/strict';
import { SOUS_GENRES, choisir, classer, ecrire } from './genres.mjs';
import { SOUS_GENRES as PUCES } from '../../src/store/filters.js';

test('genres : les noms des deux sources se rejoignent, « hip-hop » seul ne dit rien', () => {
  assert.deepEqual(classer(['Conscious Hip-Hop music', 'UK drill', 'rap engagé', 'cloud rap']), [
    'drill',
    'cloud',
    'conscient',
  ]);
  assert.deepEqual(classer(['hip hop', 'French hip-hop', 'rap français', 'music video']), []);
});

test('genres : ceux du disque passent devant ; sans eux, il hérite de ses artistes', () => {
  assert.deepEqual(choisir(['hip hop', 'boom bap'], ['trap']), { genres: ['boombap'], herite: false });
  assert.deepEqual(choisir(['hip hop'], ['trap', 'pop rap']), { genres: ['trap', 'pop'], herite: true });
  assert.deepEqual(choisir([], []), { genres: [], herite: true });
});

test('genres : le fichier écrit est trié', () => {
  const src = ecrire({ rb: ['trap', 'pop'], 'd12-3': ['drill'] });
  assert.ok(src.indexOf("'d12-3': 'drill',") < src.indexOf("rb: 'trap pop',"));
});

test('genres : les puces de l’app et le recensement parlent des mêmes sous-genres, dans le même ordre', () => {
  assert.deepEqual(
    PUCES.map(p => p[0]),
    Object.keys(SOUS_GENRES)
  );
});
