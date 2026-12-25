import test from 'node:test';
import assert from 'node:assert/strict';
import { TILT, clampTilt, discHidden, discRest, fitSize, flipTarget, glareShift, glide, isBack } from './vinyl3d.js';

test('inspecteur : l’inclinaison est bornée, le dos se reconnaît à tous les tours', () => {
  assert.equal(clampTilt(200), TILT);
  assert.equal(clampTilt(-200), -TILT);
  assert.equal(isBack(0), false);
  assert.equal(isBack(180), true);
  assert.equal(isBack(-540), true);
  assert.equal(isBack(725), false);
});

test('inspecteur : « Retourner » donne toujours l’autre face, à plat', () => {
  for (const ry of [-700, -181, -18, 0, 12, 95, 178, 361, 900]) {
    const to = flipTarget(ry);
    assert.equal(Math.abs(to % 180), 0, String(ry));
    assert.equal(isBack(to), !isBack(Math.round(ry / 180) * 180), String(ry));
    assert.ok(to > ry, String(ry));
  }
});

test('inspecteur : l’élan s’éteint, et pareil à 60 ou 120 images par seconde', () => {
  const lance = dt => {
    let v = 6,
      x = 0;
    for (let i = 0; i < 600 && v; i++) {
      const g = glide(v, dt, 0.93);
      x += g.moved;
      v = g.v;
    }
    return { v, x };
  };
  assert.equal(lance(1).v, 0);
  assert.ok(Math.abs(lance(1).x - lance(0.5).x) < 6);
});

test('inspecteur : le reflet suit l’angle, le disque se pose d’un côté ou de l’autre', () => {
  assert.equal(glareShift(0, 0), 0);
  assert.ok(glareShift(40, 0) > 0 && glareShift(-40, 0) < 0);
  assert.equal(glareShift(90, 48), 75);
  assert.equal(discRest(0.2, 0.02), 1);
  assert.equal(discRest(0.8, -0.02), 0);
  assert.equal(discRest(0.6, 0), 1);
  assert.equal(discRest(0.3, 0), 0);
});

test('inspecteur : la tracklist prend la plus grande taille qui tient', () => {
  assert.equal(
    fitSize(() => true, 4, 14),
    14
  );
  assert.equal(
    fitSize(() => false, 4, 14),
    4
  );
  assert.ok(Math.abs(fitSize(s => s <= 9.3, 4, 14) - 9.3) <= 0.2);
});

test('inspecteur : seule la partie sortie du disque est dessinée', () => {
  // rentré : il ne dépasse que de 7 % d’une pochette, soit un peu plus de 7 % de sa propre largeur
  assert.ok(Math.abs(discHidden(0, 0.13, 0.94, 0.54) - 92.55) < 0.01);
  assert.ok(Math.abs(discHidden(1, 0.13, 0.94, 0.54) - 35.11) < 0.01);
  assert.equal(discHidden(1, 0.13, 0.94, 2), 0);
});
