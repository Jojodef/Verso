import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL, S } from '../data/index.js';
import { avisDe, punchlineDe } from './partage.js';

const [son] = Object.keys(S);
const st = {
  prop: { pl: [{ id: 'x', s: son, line: 'Une ligne', title: 'ancien', artist: 'ancien' }] },
  pc: [],
  rep: {},
  user: null,
};

test('une punchline proposée sur un son du catalogue prend son titre et son disque', () => {
  const d = punchlineDe(st, 'p:x');
  assert.equal(d.line, 'Une ligne');
  assert.equal(d.titre, S[son].t);
  assert.equal(d.al, S[son].al);
  assert.equal(punchlineDe(st, 'p:inconnue'), null);
});

test('hors catalogue : sans disque', () => {
  const libre = { ...st, prop: { pl: [{ id: 'y', line: 'L', title: 'Titre', artist: 'Qui' }] } };
  assert.deepEqual(punchlineDe(libre, 'p:y'), { line: 'L', titre: 'Titre', artiste: 'Qui', al: null });
});

test('avis sur un son : la pochette est celle de son disque', () => {
  const d = avisDe({ k: 's:' + son, u: 'moi', v: 4.5, text: '  Bien  ' });
  assert.equal(d.al, S[son].al);
  assert.ok(AL[d.al]);
  assert.deepEqual([d.v, d.text, d.titre], [4.5, 'Bien', S[son].t]);
});
