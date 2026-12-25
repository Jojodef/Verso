import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S } from '../data/index.js';
import { INVITES } from '../data/invites.js';
import { bare } from '../lib/match.js';
import { matchSong } from './proposals.js';

test('invités : ajoutés au titre, sans gêner la recherche de l’extrait ni le rattachement d’une punchline', () => {
  for (const [id, nom] of Object.entries(INVITES)) {
    assert.ok(S[id].t.endsWith(` (feat. ${nom})`), id);
    assert.equal(bare(S[id].t), bare(S[id].t.replace(/ \(feat\..*\)$/, ''))); // l'extrait se vérifie sur le titre seul
  }
  const id = 'd1115733172-4332989782';
  assert.equal(matchSong('7 vies', 'Bouzbor'), id);
  assert.equal(matchSong('7 Vies (feat. Nala Una)', 'Bouzbor'), id);
  assert.equal(matchSong('7 vies', 'Nala Una'), null);
});
