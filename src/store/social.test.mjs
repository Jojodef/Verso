/* Volet social, part pure : npm test */
import test from 'node:test';
import assert from 'node:assert/strict';
import { AL, S } from '../data/index.js';
import {
  ago,
  commun,
  friendsOf,
  likePattern,
  receivedOf,
  relationWith,
  sansDoublon,
  toFeed,
  toRelation,
  toReview,
} from './social.js';

const al = Object.keys(AL)[0],
  [b, c] = Object.keys(AL).slice(1),
  son = Object.keys(S)[0],
  bob = { username: 'bob', xp: 30 };
const row = p => ({
  id: 'r1',
  user_id: 'u2',
  item_type: 'album',
  item_id: al,
  score: '4.5',
  review: null,
  created_at: '2026-01-02T10:00:00Z',
  likes_count: 3,
  comments_count: 1,
  profiles: bob,
  ...p,
});

test('la recherche échappe le joker de la base et ignore le reste', () => {
  assert.equal(likePattern('@Mc_J%'), '%mc\\_j%');
  assert.equal(likePattern(' a '), null);
  assert.equal(likePattern('%%%'), null);
});

test('une relation se lit selon la personne connectée', () => {
  const x = {
    id: 1,
    asker: 'u1',
    target: 'u2',
    status: 'pending',
    a: { id: 'u1', username: 'ana', xp: 0 },
    t: { id: 'u2', ...bob },
  };
  assert.equal(toRelation(x, 'u1').st, 'envoyee');
  assert.equal(toRelation(x, 'u1').who.u, 'bob');
  assert.equal(toRelation(x, 'u2').st, 'recue');
  assert.equal(toRelation({ ...x, status: 'accepted' }, 'u2').st, 'ami');
  assert.equal(toRelation({ ...x, a: null }, 'u2'), null);
  const st = { so: { rel: [toRelation(x, 'u2')], bl: [] } };
  assert.equal(receivedOf(st).length, 1);
  assert.equal(friendsOf(st).length, 0);
  assert.equal(relationWith(st, 'u1').st, 'recue');
  assert.deepEqual(friendsOf({ so: { rel: null, bl: [] } }), []);
});

test('un avis d’un membre est revérifié', () => {
  assert.equal(toReview(row()).k, 'a:' + al);
  assert.equal(toReview(row()).v, 4.5);
  assert.equal(toReview(row(), { r1: true }).fire, 2, 'mon feu est compté à part');
  assert.equal(toReview(row({ item_type: 'single', item_id: son })).k, 's:' + son);
  assert.equal(toReview(row({ score: 99 })).v, 5);
  assert.equal(toReview(row({ item_id: 'inconnu' })), null);
  assert.equal(toReview(row({ item_type: 'autre' })), null);
  assert.equal(toReview(row({ profiles: { username: '<b>' } })), null);
  assert.equal(toReview(row({ score: null, review: '  ' })), null);
});

test('le fil réunit les disques du même jour et écarte ce qui n’existe plus', () => {
  const x = (id, kind, p) => ({ id, kind, user_id: 'u2', profiles: bob, created_at: '2026-01-02T10:00:00Z', ...p });
  const f = toFeed([
    x(6, 'palier', { tier: 100 }),
    x(5, 'disque', { item: 'a:' + al }),
    x(4, 'disque', { item: 'a:' + b }),
    x(3, 'disque', { item: 'a:' + c, created_at: '2025-12-20T10:00:00Z' }),
    x(2, 'note', { ratings: row() }),
    x(1, 'note', { ratings: null }),
    x(0, 'palier', { tier: 7 }),
  ]);
  assert.deepEqual(
    f.map(i => i.kind),
    ['palier', 'disque', 'disque', 'note']
  );
  assert.equal(f[0].tier[2], 'Disque de Platine');
  assert.equal(f[1].keys.length, 2);
  assert.equal(f[3].review.u, 'bob');
});

test('dates et goûts communs', () => {
  const now = Date.parse('2026-06-10T12:00:00Z');
  assert.equal(ago('2026-06-10T11:55:00Z', now), 'il y a 5 min');
  assert.equal(ago('2026-06-10T09:00:00Z', now), 'il y a 3 h');
  assert.equal(ago('2026-06-09T10:00:00Z', now), 'hier');
  assert.equal(ago('?', now), '');
  assert.deepEqual(commun({ ['a:' + al]: 4 }, [toReview(row())]), { n: 1, ecart: 0.5 });
  assert.equal(commun({}, [toReview(row())]), null);
});

test('disque fusionné : une ligne par personne, celle du nouvel identifiant', () => {
  const x = (user_id, item_id) => ({ user_id, item_type: 'album', item_id });
  const [vieux, neuf, autre, seul] = [
    x('u1', 'd1136878371'),
    x('u1', 'rea859f86'),
    x('u1', 'ra475a63d'),
    x('u2', 'd1136878371'),
  ];
  assert.deepEqual(sansDoublon([vieux, neuf, autre, seul]), [neuf, autre, seul]);
  assert.deepEqual(sansDoublon([neuf, vieux]), [neuf]);
});
