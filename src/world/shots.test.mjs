import assert from 'node:assert/strict';
import test from 'node:test';
import { PITCH, ZOOM, wallUp } from './orbit.js';
import { DUREE, pose } from './shots.js';

const instants = Array.from({ length: DUREE * 30 + 1 }, (_, i) => i / 30);

test('la vidéo dure entre 10 et 12 s et finit sur la vue de départ', () => {
  assert.ok(DUREE >= 10 && DUREE <= 12);
  const fin = pose(DUREE);
  assert.equal(fin.yaw, Math.PI / 4);
  assert.equal(fin.zoom, 1);
});

test('les deux murs du fond restent debout, les deux autres couchés', () => {
  for (const t of instants) {
    const { yaw } = pose(t);
    for (const [mur, debout] of [
      ['left', true],
      ['right', true],
      ['front', false],
      ['side', false],
    ])
      assert.equal(wallUp(mur, yaw), debout, `${mur} à ${t.toFixed(2)} s`);
  }
});

test('le trajet reste dans les limites de la caméra et ne saute jamais', () => {
  let avant = pose(0);
  for (const t of instants) {
    const p = pose(t);
    assert.ok(p.zoom >= ZOOM[0] && p.zoom <= ZOOM[1] + 0.02, `zoom ${p.zoom} à ${t.toFixed(2)} s`);
    assert.ok(p.pitch >= PITCH[0] && p.pitch <= PITCH[1]);
    for (const a of ['yaw', 'pitch', 'zoom', 'x', 'y', 'z'])
      assert.ok(Math.abs(p[a] - avant[a]) < 0.05, `${a} saute à ${t.toFixed(2)} s`);
    avant = p;
  }
});
