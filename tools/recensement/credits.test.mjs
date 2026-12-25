import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reconnaitre, regrouper, solo } from './credits.mjs';

const ARTISTES = {
  isha: { nom: 'ISHA', mbid: 'm-isha', deezer: 1 },
  limsa: { nom: 'Limsa', mbid: 'm-limsa' },
  nala: { nom: 'Nala Una', deezer: 3 },
};
const titre = (mbid, artistes) => ({ mbid, titre: mbid, ...(artistes ? { artistes } : {}) });
const commun = [
  { nom: 'ISHA', mbid: 'm-isha' },
  { nom: 'Limsa d’Aulnay', mbid: 'm-limsa' },
];
const disque = (mbid, titres, artistes) => ({ titre: mbid, mbid, titres, ...(artistes ? { artistes } : {}) });
const idDe = al => al.mbid;

test('crédit : par identifiant, sinon par le nom ; un homonyme est écarté', () => {
  assert.deepEqual(reconnaitre(commun, ARTISTES), { ids: ['isha', 'limsa'], inconnus: [] });
  assert.deepEqual(reconnaitre([{ nom: 'isha', deezer: 99 }], ARTISTES), { ids: [], inconnus: ['isha'] });
  assert.deepEqual(reconnaitre([{ nom: 'Limsa', deezer: 7 }], ARTISTES).ids, ['limsa']); // pas de Deezer connu : le nom
  assert.deepEqual(reconnaitre([{ nom: 'Vzo', deezer: 8 }], ARTISTES).inconnus, ['Vzo']);
});

test('projet commun présent chez deux artistes : un seul disque, le premier crédité en principal', () => {
  const al = disque('bc', [titre('t1')], commun);
  const { disques } = regrouper(
    [
      { id: 'limsa', albums: [al] },
      { id: 'isha', albums: [al] },
    ],
    ARTISTES,
    idDe
  );
  assert.equal(disques.length, 1);
  assert.deepEqual(disques[0].artistes, ['isha', 'limsa']);
  assert.equal(disques[0].titres[0].artistIds, undefined); // les titres suivent l'album
});

test('recensé chez un seul des deux : l’autre l’a aussi ; sans crédit, un seul artiste', () => {
  const { disques } = regrouper(
    [{ id: 'limsa', albums: [disque('bc', [titre('t1')], commun), disque('solo', [titre('t2')])] }],
    ARTISTES,
    idDe
  );
  assert.deepEqual(disques[0].artistes, ['isha', 'limsa']);
  assert.deepEqual(disques[1].artistes, ['limsa']);
});

test('invité sur un titre : artistIds sur le son seulement ; les inconnus du disque sont signalés', () => {
  const invite = [
    { nom: 'Limsa', mbid: 'm-limsa' },
    { nom: 'ISHA', mbid: 'm-isha' },
  ];
  const vzo = [
    { nom: 'Limsa', mbid: 'm-limsa' },
    { nom: 'Vzo', mbid: 'm-vzo' },
  ];
  const { disques, inconnus } = regrouper(
    [{ id: 'limsa', albums: [disque('ep', [titre('t1', invite), titre('t2')]), disque('s', [titre('t3')], vzo)] }],
    ARTISTES,
    idDe
  );
  assert.deepEqual(disques[0].titres[0].artistIds, ['limsa', 'isha']);
  assert.equal(disques[0].titres[1].artistIds, undefined);
  assert.deepEqual(disques[1].artistes, ['limsa']);
  assert.deepEqual(inconnus, [{ nom: 'Vzo', disque: 's' }]);
});

test('deux éditions différentes du même projet : refus', () => {
  assert.throws(() =>
    regrouper(
      [
        { id: 'isha', albums: [disque('bc', [titre('t1')], commun)] },
        { id: 'limsa', albums: [disque('bc', [titre('t1'), titre('t2')], commun)] },
      ],
      ARTISTES,
      idDe
    )
  );
});

test('solo sur un projet commun : les seuls artistes déclarés, puis les invités', () => {
  assert.deepEqual(solo(['isha', 'limsa'], undefined, ['limsa']), ['limsa']);
  assert.deepEqual(solo(['isha', 'limsa'], ['isha', 'limsa', 'x'], ['isha']), ['isha', 'x']);
  for (const seuls of [[], ['isha', 'limsa'], ['autre']])
    assert.throws(() => solo(['isha', 'limsa'], undefined, seuls));
});
