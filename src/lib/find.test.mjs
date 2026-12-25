import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pick } from './find.js';

const list = ['7 vies (feat. nala una) bouzbor', 'tourne mgl bouzbor', 'vies bouzbor 7', 'autre chose'];
const all = (q, n) => pick(list, x => x, q, n);

test('recherche : la phrase exacte d’abord, puis tous les mots dans le désordre', () => {
  assert.deepEqual(all('vies bouzbor'), [list[2], list[0]]);
  assert.deepEqual(all('7 vies bouzbor'), [list[0], list[2]]);
  assert.deepEqual(all('7 vies nala'), [list[0]]);
  assert.deepEqual(all('bouzbor', 2), [list[0], list[1]]);
  assert.deepEqual(all('vie'), [list[0], list[2]]);
  assert.deepEqual(all('rien du tout'), []);
});
