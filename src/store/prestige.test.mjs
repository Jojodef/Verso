import test from 'node:test';
import assert from 'node:assert/strict';
import { initialState } from './reducer.js';
import { TIERS, vinylOf } from './prestige.js';

test('le vinyle de collection suit les XP, le même compteur que l’en-tête du profil', () => {
  const at = xp => vinylOf({ ...initialState(), xp });
  assert.deepEqual([at(0).tier[2], at(0).xp, at(0).next[0], at(0).pct], ['Vinyle Noir', 0, 25, 0]);
  assert.deepEqual([at(30).tier[2], at(30).xp, at(30).next[0]], ['Disque d’Or', 30, 100]);
  for (const [min, , nom] of TIERS) assert.equal(at(min).tier[2], nom);
  assert.equal(at(1000).next, null);
  assert.equal(at(1000).pct, 100);
});
