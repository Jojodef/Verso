import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL, artistIdsOf } from '../data/index.js';
import { recapOf } from './recap.js';

const [a1, a2, a3, a4] = Object.keys(AL).filter(i => artistIdsOf(i).length === 1);

test('récap : albums, sons et moyenne générale', () => {
  const son = AL[a1].tr[0];
  const R = recapOf({ ['a:' + a1]: 5, ['a:' + a2]: 4, ['s:' + son]: 3 });
  assert.deepEqual([R.total, R.albums, R.sons], [3, 2, 1]);
  assert.equal(R.moyenne, 4);
});

test('récap : sans note, ou avec une note retirée ou un titre disparu du catalogue, rien ne compte', () => {
  const vide = { total: 0, albums: 0, sons: 0, moyenne: 0, artistes: [], meilleurs: [] };
  assert.deepEqual(recapOf({}), vide);
  assert.deepEqual(recapOf({ ['a:' + a1]: 0, 'a:parti': 5, 's:parti': 2 }), vide);
});

test('récap : les artistes les plus notés d’abord, trois au plus', () => {
  const autres = Object.keys(AL).filter(i => artistIdsOf(i).join() !== artistIdsOf(a1).join());
  const notes = Object.fromEntries([...AL[a1].tr.slice(0, 3).map(s => ['s:' + s, 2]), ['a:' + a1, 2]]);
  autres.slice(0, 40).forEach(i => (notes['a:' + i] ||= 5));
  const R = recapOf(notes);
  assert.equal(R.artistes.length, 3);
  assert.ok(R.artistes[0].n >= R.artistes[1].n && R.artistes[1].n >= R.artistes[2].n);
  const seul = recapOf({ ['a:' + a1]: 2, ['s:' + AL[a1].tr[0]]: 4 });
  assert.deepEqual(
    seul.artistes.map(x => [x.id, x.n, x.moyenne]),
    [[artistIdsOf(a1)[0], 2, 3]]
  );
});

test('récap : une note compte pour chaque artiste d’un projet commun', () => {
  const duo = Object.keys(AL).find(i => artistIdsOf(i).length > 1);
  assert.deepEqual(
    recapOf({ ['a:' + duo]: 4 })
      .artistes.map(x => x.id)
      .sort(),
    [...artistIdsOf(duo)].sort()
  );
});

test('récap : les meilleurs albums, la note la plus récente devant à égalité ; les sons n’y sont pas', () => {
  const R = recapOf({
    ['a:' + a1]: 3,
    ['a:' + a2]: 5,
    ['a:' + a3]: 4,
    ['a:' + a4]: 5,
    ['s:' + AL[a1].tr[0]]: 5,
  });
  assert.deepEqual(R.meilleurs, ['a:' + a4, 'a:' + a2, 'a:' + a3]);
});
