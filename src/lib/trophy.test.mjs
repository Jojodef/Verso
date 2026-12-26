/* Disque de palier : npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { REST, landing, settled, spring } from './trophy.js';

test('le disque se pose sur la face la plus proche, plus loin avec de l’élan', () => {
  assert.equal(landing(REST.ry + 30, 0), REST.ry);
  assert.equal(landing(REST.ry + 100, 0), REST.ry + 180);
  assert.equal(landing(REST.ry, 1000), REST.ry + 360);
});
test('le ressort s’arrête sur sa cible, même avec des images longues', () => {
  for (const dt of [1 / 120, 1 / 60, 0.2]) {
    let x = 200,
      v = 900,
      n = 0;
    while (!settled(x, v, 0) && n++ < 2000) [x, v] = spring(x, v, 0, dt);
    assert.ok(n < 900, `arrêt en ${n} pas`);
  }
});
