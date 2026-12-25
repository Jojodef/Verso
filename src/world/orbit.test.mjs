import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PITCH, ZOOM, goHome, makeOrbit, pan, step, turn, wallUp, zoomBy } from './orbit.js';

const HOME = { yaw: Math.PI / 4, pitch: 0.45 };
const settle = o => {
  let n = 0;
  while (step(o, 1 / 60) && n < 2000) n++;
  return n;
};

test('orbite : on fait le tour complet, la hauteur reste bornée', () => {
  const o = makeOrbit(HOME);
  for (let i = 0; i < 8; i++) turn(o, 0.5, 1);
  assert.ok(settle(o) < 2000); // la boucle s'arrête
  assert.ok(Math.abs(o.yaw - (HOME.yaw - 4 * Math.PI)) < 1e-6);
  assert.equal(o.pitch, PITCH[1]);
});

test('orbite : le zoom est borné, vise le point touché et revient au milieu en reculant', () => {
  const o = makeOrbit(HOME);
  for (let i = 0; i < 20; i++) zoomBy(o, 0.8, { x: 1, y: 0.5, z: -1 });
  assert.equal(o.g.zoom, ZOOM[0]);
  assert.ok(o.g.x > 0.5 && o.g.z < -0.5);
  assert.equal(zoomBy(o, 0.8), false); // au bout : la page peut reprendre la molette
  for (let i = 0; i < 20; i++) zoomBy(o, 1.25);
  assert.equal(o.g.zoom, ZOOM[1]);
  assert.equal(o.g.x + 0, 0);
  pan(o, { x: 9, y: 0, z: -9 }, 1);
  assert.deepEqual([o.g.x, o.g.z], [1, -1]);
});

test('orbite : l’élan s’éteint, et « recentrer » prend le chemin le plus court', () => {
  const o = makeOrbit(HOME);
  turn(o, -2.1, 0);
  settle(o);
  o.v.yaw = 5;
  assert.ok(settle(o) < 2000);
  goHome(o);
  assert.ok(Math.abs(o.g.yaw - o.yaw) <= Math.PI + 1e-9);
  settle(o);
  assert.ok(Math.abs(Math.sin(o.yaw) - Math.sin(HOME.yaw)) < 1e-6);
});

test('orbite : « réduire les animations » va droit au but', () => {
  const o = makeOrbit(HOME);
  turn(o, 0.2, 0);
  o.v.yaw = 3;
  assert.equal(step(o, 1 / 60, true), false);
  assert.equal(o.yaw, o.g.yaw);
});

test('orbite : deux murs au moins restent debout, jamais celui qui cache la pièce', () => {
  assert.deepEqual(
    ['left', 'right', 'front', 'side'].map(w => wallUp(w, HOME.yaw)),
    [true, true, false, false]
  );
  assert.deepEqual(
    ['left', 'right', 'front', 'side'].map(w => wallUp(w, HOME.yaw + Math.PI)),
    [false, false, true, true]
  );
  for (let y = 0; y < 6.3; y += 0.05)
    assert.ok(['left', 'right', 'front', 'side'].filter(w => wallUp(w, y)).length >= 2);
});
