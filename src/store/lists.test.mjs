import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AL, S } from '../data/index.js';
import { LIMITES, badge, checkList, cleanItems, draftOf, listChanged, move, toList, toNotif } from './lists.js';

const al = 'a:' + Object.keys(AL)[0],
  son = 's:' + Object.keys(S)[0];
const uid = '11111111-1111-4111-8111-111111111111';

test('titres : seulement ceux du catalogue, sans doublon, dans l’ordre ; 100 au plus à l’enregistrement', () => {
  assert.deepEqual(cleanItems([son, al, son, 'a:inconnu', 'x', null, 3]), [son, al]);
  assert.deepEqual(cleanItems('a:al1'), []);
  const tous = Object.keys(S)
    .slice(0, LIMITES.titres + 5)
    .map(i => 's:' + i);
  assert.ok(checkList({ title: 'Tout', items: tous }).error);
});

test('enregistrer demande un titre visible et respecte les longueurs', () => {
  assert.ok(checkList({ title: '  \u200B ', description: '', items: [] }).error);
  assert.ok(checkList({ title: 'x'.repeat(61), items: [] }).error);
  assert.ok(checkList({ title: 'Nuit', description: 'x'.repeat(281), items: [] }).error);
  assert.deepEqual(checkList({ title: ' Nuit ', description: ' calme ', items: [al, 'a:non'] }).values, {
    title: 'Nuit',
    description: 'calme',
    items: [al],
  });
});

test('brouillon : changé seulement si on touche au titre, au texte ou à l’ordre', () => {
  const d = draftOf({ id: 'x', title: 'Nuit', description: '', items: [al, son] });
  assert.equal(listChanged(d), false);
  assert.equal(listChanged({ ...d, items: move(d.items, 0, 1) }), true);
  assert.equal(listChanged(draftOf()), false);
});

test('monter et descendre sans sortir de la liste', () => {
  assert.deepEqual(move([1, 2, 3], 0, 1), [2, 1, 3]);
  assert.deepEqual(move([1, 2, 3], 2, -1), [1, 3, 2]);
  const l = [1, 2];
  assert.equal(move(l, 0, -1), l);
  assert.equal(move(l, 1, 1), l);
});

test('liste relue : revérifiée, écartée sans titre', () => {
  const l = toList({ id: 'i', user_id: uid, title: 'Nuit', items: [al, 'a:non'], profiles: { username: 'jojo' } });
  assert.equal(l.u, 'jojo');
  assert.deepEqual(l.items, [al]);
  assert.equal(toList({ id: 'i', title: '   ' }), null);
  assert.equal(toList(undefined), null);
});

test('notification : écartée quand ce qu’elle annonce n’est plus lisible', () => {
  const me = { id: uid, username: 'moi', xp: 0 },
    actor = { username: 'ami', xp: 1 },
    ratings = { id: 'r', item_type: 'album', item_id: al.slice(2), score: 4, created_at: '2026-12-01' };
  const base = { id: 1, actor_id: '22222222-2222-4222-8222-222222222222', actor, created_at: '2026-12-02' };
  assert.equal(toNotif({ ...base, kind: 'ami', friendship_id: 7 }, me).demande, 7);
  assert.equal(toNotif({ ...base, kind: 'feu', ratings }, me).review.k, al);
  assert.equal(toNotif({ ...base, kind: 'com', ratings, rating_comments: { text: ' Oui ' } }, me).texte, 'Oui');
  assert.equal(toNotif({ ...base, kind: 'com', ratings, rating_comments: null }, me), null);
  assert.equal(toNotif({ ...base, kind: 'feu', ratings: null }, me), null);
  assert.equal(toNotif({ ...base, actor: null, kind: 'ami', friendship_id: 7 }, me), null);
  assert.equal(badge(3), '3');
  assert.equal(badge(12), '9+');
});
