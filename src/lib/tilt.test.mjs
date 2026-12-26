import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TILT_MAX, dragTilt, springStep, throwSpeed } from './tilt.js';

test('glisser incline dans le sens du doigt, jamais au-delà de la butée', () => {
  assert.equal(dragTilt(0, 0, 360), 0);
  assert.ok(dragTilt(0, 40, 360) > 0 && dragTilt(0, -40, 360) < 0);
  assert.equal(dragTilt(0, 5000, 360), TILT_MAX);
  assert.equal(dragTilt(10, -5000, 360), -TILT_MAX);
  assert.ok(Number.isFinite(dragTilt(0, 10, 0))); // cadre pas encore mesuré
});

test('au lâcher, la pièce revient à plat, même lancée, et s’arrête', () => {
  for (const start of [
    { a: 15, v: 0 },
    { a: -12, v: -140 },
    { a: 0, v: 140 },
  ]) {
    let s = start,
      n = 0,
      max = 0;
    while (!s.rest && n < 600) {
      s = springStep(s, 1 / 60);
      max = Math.max(max, Math.abs(s.a));
      n++;
    }
    assert.ok(s.rest && s.a === 0, 'pas revenue au repos');
    assert.ok(n < 150, `trop long : ${n} images`);
    assert.ok(max <= TILT_MAX);
  }
  // une image très en retard ne fait pas sauter le ressort
  assert.ok(Math.abs(springStep({ a: 15, v: 0 }, 2).a) <= 15);
  assert.equal(throwSpeed(9000), 140);
});
