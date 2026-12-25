import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL, S } from '../data/index.js';
import { FUSIONS, actuel, anciensDe } from '../data/fusions.js';
import { fromPath } from '../lib/route.js';
import { cleanEdit } from './edits.js';
import { cleanPl } from './proposals.js';

const RETIRE = 'd1136878371', // « Zombie Life (10 Years Anniversary) »
  GARDE = 'rea859f86';
const [ANCIEN, NEUF] = Object.entries(FUSIONS.find(f => f.retire === RETIRE).sons)[0];

test('un disque en double n’apparaît qu’une fois, ses titres nouveaux à la suite', () => {
  assert.equal(AL[RETIRE], undefined);
  assert.equal(AL[GARDE].tr.length, 29);
  assert.equal(new Set(AL[GARDE].tr).size, 29);
  for (const id of AL[GARDE].tr) assert.equal(S[id].al, GARDE);
  for (const [ancien, neuf] of Object.entries(FUSIONS[0].sons)) {
    assert.equal(S[ancien], undefined);
    assert.ok(AL[GARDE].tr.includes(neuf));
  }
});

test('un ancien identifiant mène au titre gardé', () => {
  assert.deepEqual([actuel(RETIRE), actuel(ANCIEN), actuel(NEUF)], [GARDE, NEUF, NEUF]);
  assert.deepEqual([anciensDe(GARDE), anciensDe(NEUF)], [[RETIRE], [ANCIEN]]);
  assert.equal(actuel('__proto__'), '__proto__');
  assert.deepEqual(fromPath('/album/' + RETIRE), { v: 'al', al: GARDE });
  assert.deepEqual(fromPath('/son/' + ANCIEN), { v: 'tr', tk: NEUF, al: GARDE });
});

test('une punchline ou un edit gardés sous un ancien identifiant restent sur le titre', () => {
  const p = cleanPl({ id: 'x', title: 'Titre', artist: 'Hamza', line: 'Une ligne', tag: 'ego', s: ANCIEN });
  assert.equal(p.s, NEUF);
  const e = cleanEdit({ id: 'e1', s: ANCIEN, url: 'https://www.tiktok.com/@moi/video/7521859681187400911' });
  assert.deepEqual([e.s, e.al], [NEUF, GARDE]);
});
