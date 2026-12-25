import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL, artistIdsOf } from '../data/index.js';
import { FRISE } from '../data/frise-evenements.js';
import { allArtists, artistInfo } from './artists.js';

const oldest = id =>
  Math.min(
    ...Object.keys(AL)
      .filter(a => artistIdsOf(a).includes(id))
      .map(a => AL[a].y)
  );

test('actif depuis : sans date saisie, jamais l’année du plus ancien disque', () => {
  // GIMS n'a pas de début saisi ; sa fiche ne donne qu'une date de naissance
  assert.ok(!(FRISE.gims || []).some(m => m.k === 'debut'));
  assert.equal(artistInfo('gims').debut, null);
  assert.ok(oldest('gims') > 0);
});

test('actif depuis : le début saisi dans la frise donne l’année', () => {
  for (const { id } of allArtists()) {
    const m = (FRISE[id] || []).find(x => x.k === 'debut');
    if (m) assert.equal(artistInfo(id).debut, Number(m.date.slice(0, 4)), id);
  }
});
